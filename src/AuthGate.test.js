import { fireEvent, render, screen } from "@testing-library/react";
import { useMsal } from "@azure/msal-react";
import AuthGate from "./AuthGate";

jest.mock("@azure/msal-react", () => ({ useMsal: jest.fn() }));

function mount(accounts = [], inProgress = "none") {
  const instance = {
    addEventCallback: jest.fn(), removeEventCallback: jest.fn(),
    getActiveAccount: () => instance.active, setActiveAccount: jest.fn(a => { instance.active = a; }),
    loginRedirect: jest.fn(), logoutRedirect: jest.fn(),
  };
  useMsal.mockReturnValue({ instance, accounts, inProgress });
  render(<AuthGate>Dashboard</AuthGate>);
  return instance;
}

const account = { homeAccountId: "one", name: "Alex" };

test("waits for MSAL before mounting the dashboard", () => {
  mount([account], "startup");
  expect(screen.queryByText("Dashboard")).toBeNull();
});

test.each([[], [account, { homeAccountId: "two" }]].map(accounts => [accounts]))(
  "requires sign-in without an unambiguous account %j", accounts => {
    const instance = mount(accounts);
    expect(screen.queryByText("Dashboard")).toBeNull();
    fireEvent.click(screen.getByText("Sign in with Microsoft"));
    expect(instance.loginRedirect).toHaveBeenCalledTimes(1);
  }
);

test("restores one account and removes the demo selection on logout", () => {
  sessionStorage.setItem("mealCoach.profileId", "abc");
  const instance = mount([account]);
  expect(instance.setActiveAccount).toHaveBeenCalledWith(account);
  expect(screen.getByText("Dashboard")).toBeTruthy();
  fireEvent.click(screen.getByText("Sign out"));
  expect(sessionStorage.getItem("mealCoach.profileId")).toBeNull();
  expect(instance.logoutRedirect).toHaveBeenCalledWith({ account });
  expect(screen.queryByText("Dashboard")).toBeNull();
});
