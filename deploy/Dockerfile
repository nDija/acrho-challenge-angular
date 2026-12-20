FROM node:24-alpine
WORKDIR /app
COPY dist/acrho-challenge-angular/browser/ /site/
COPY dist/acrho-challenge-angular/server/ dist/acrho-challenge-angular/server/
COPY dist/local-settings/ /settings/
COPY deploy/ssr.mjs deploy/
ENV HOST=0.0.0.0 SITE_URL=file:///site/ TZ=Europe/Brussels
USER node
EXPOSE 4000
CMD ["node", "deploy/ssr.mjs"]
