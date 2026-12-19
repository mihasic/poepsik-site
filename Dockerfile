FROM nginx:alpine
COPY --from=ghcr.io/astral-sh/uv@sha256:63f073253f2826c7776cfd6072c08003422c4ada0ed87c7edc734ad2358f2c7f /uv /usr/local/bin/uv
RUN apk add --no-cache python3 ca-certificates && mkdir -p /srv && chown nginx /srv
WORKDIR /app
COPY games.lock.json scripts/arcade.py scripts/bootstrap.py scripts/receiver.py scripts/start.sh ./
ENV UV_CACHE_DIR=/tmp/uv
USER nginx
RUN uv run --offline --no-project --no-python-downloads python -B bootstrap.py
USER root
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
RUN sed -i '/^user /d; s|/run/nginx.pid|/tmp/nginx.pid|' /etc/nginx/nginx.conf && chown -R nginx /var/cache/nginx
USER nginx
EXPOSE 8080
ENTRYPOINT ["/bin/sh", "/app/start.sh"]
