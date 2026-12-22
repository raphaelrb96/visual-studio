# render-worker (Cloud Run CPU-only · Node 20 + Playwright Chromium + FFmpeg)
FROM mcr.microsoft.com/playwright:v1.48.2-jammy

RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY server.mjs ./server.mjs

ENV PORT=8080
EXPOSE 8080

CMD ["node", "server.mjs"]
