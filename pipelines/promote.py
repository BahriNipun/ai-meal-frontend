"""Update only the Meal Web container in a disposable infrastructure checkout."""
import os
from pathlib import Path
import re
import subprocess
import sys

import yaml


def release_image(artifact, repository, commit):
    lines = artifact.read_text(encoding="utf-8").splitlines()
    if (len(lines) != 2 or not re.fullmatch(r"[a-f0-9]{40}", commit)
            or lines[0] != f"SOURCE_COMMIT={commit}"
            or not re.fullmatch(rf"MEAL_WEB_IMAGE={re.escape(repository)}@sha256:[a-f0-9]{{64}}", lines[1])):
        raise ValueError("Expected this build's source commit and a pinned Meal Web image")
    return lines[1].split("=", 1)[1]


def web_container(deployment):
    if (deployment.get("kind") != "Deployment" or deployment["metadata"]["name"] != "meal-web"):
        raise ValueError("Expected the Meal Web Deployment")
    containers = deployment["spec"]["template"]["spec"]["containers"]
    matches = [c for c in containers if c["name"] == "meal-web"]
    if len(matches) != 1:
        raise ValueError("Expected exactly one meal-web container")
    return matches[0]


def promote(artifact, app, repository, commit):
    image = release_image(artifact, repository, commit)
    path = app / "deployment.yaml"
    if not path.is_file() or path.is_symlink():
        raise ValueError("Merge the Meal Web Deployment and Service into the platform branch first")
    original = path.read_bytes()
    text = original.decode("utf-8")
    deployment = yaml.safe_load(text)
    target = web_container(deployment)
    current = target["image"]
    if current != repository + ":pending-release" and not re.fullmatch(rf"{re.escape(repository)}@sha256:[a-f0-9]{{64}}", current):
        raise ValueError("Unexpected current Meal Web image")

    # Preserve comments, formatting and the independently managed replica count.
    updated, count = re.subn(rf"(?m)^( +image: ){re.escape(current)}(?=\r?$)",
                             lambda match: match[1] + image, text)
    target["image"] = image
    if count != 1 or yaml.safe_load(updated) != deployment:
        raise ValueError("Expected exactly one unambiguous Meal Web image field")

    try:
        path.write_bytes(updated.encode("utf-8"))
        rendered = subprocess.check_output(["kubectl", "kustomize", str(app)])
        web, = [d for d in yaml.safe_load_all(rendered) if d and d["kind"] == "Deployment"
                and d["metadata"]["name"] == "meal-web"]
        if (web_container(web)["image"] != image or
                web["spec"].get("replicas", 1) != deployment["spec"].get("replicas", 1)):
            raise ValueError("Rendered Meal Web image or replica count differs from the release")
    except Exception:
        path.write_bytes(original)
        raise
    print(f"Verified {image}, replicas={web['spec'].get('replicas', 1)}")


if __name__ == "__main__":
    promote(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3], os.environ["BUILD_SOURCEVERSION"])
