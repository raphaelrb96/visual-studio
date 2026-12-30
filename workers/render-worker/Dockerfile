# render-worker (Cloud Run CPU-only · Node 20 + Playwright Chromium + GSAP local + FFmpeg)
FROM mcr.microsoft.com/playwright:v1.48.2-jammy

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core fonts-liberation && rm -rf /var/lib/apt/lists/*

WORKDIR /app
RUN npm init -y && npm install --no-save playwright-core@1.48.2 gsap@3.12.5

COPY server.mjs ./server.mjs

ENV PORT=8080
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
EXPOSE 8080

CMD ["node", "server.mjs"]
