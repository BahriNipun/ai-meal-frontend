FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY public/ public/
COPY src/ src/
ENV CI=true GENERATE_SOURCEMAP=false REACT_APP_API_URL=/api
RUN npm run build

FROM nginx:stable-alpine AS runtime
RUN apk upgrade --no-cache
COPY --from=build /app/build/ /srv/meal-web/
COPY nginx/ /etc/nginx/
ENV MEAL_API_UPSTREAM=meal-api.meal-api.svc.cluster.local:8080
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["/bin/sh", "/etc/nginx/start.sh"]
