FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY package*.json ./
RUN npm ci
COPY public/ public/
COPY src/ src/
COPY vite.config.js index.html ./
RUN npm run build

FROM python:3.14-slim-bookworm
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 DEHIR_STATE=/var/lib/dehir
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --uid 10001 --create-home dehir \
    && install -d -m 700 -o dehir -g dehir /var/lib/dehir
COPY --from=frontend /build/dist dist/
COPY manage.py ./
COPY estate/ estate/
USER dehir
EXPOSE 8000
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "2", "--threads", "3", "--timeout", "90", "estate.wsgi"]
