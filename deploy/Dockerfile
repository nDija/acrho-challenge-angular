FROM node:24-alpine
WORKDIR /app
COPY dist/acrho-challenge-angular/browser/ /site/
COPY dist/acrho-challenge-angular/server/ dist/acrho-challenge-angular/server/
# Local preview only; the Pi SSR deployment mounts /config/maintenance.json.
COPY deploy/local-settings/maintenance.json /settings/maintenance.json
COPY deploy/ssr.mjs deploy/
ENV HOST=0.0.0.0 SITE_URL=file:///site/ TZ=Europe/Brussels
USER node
EXPOSE 4000
CMD ["node", "deploy/ssr.mjs"]
