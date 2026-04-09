FROM python:3.10-slim-bullseye


RUN apt-get update \
  && apt-get -y install libpq-dev gcc curl procps net-tools tini \
  && apt-get -y clean \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Make the app package importable for alembic, the seed script, and uvicorn
ENV PYTHONPATH=/app  

COPY requirements.txt ./requirements.txt
RUN pip install gunicorn --trusted-host pypi.org --trusted-host pypi.python.org --trusted-host=files.pythonhosted.org
RUN pip install --trusted-host pypi.org --trusted-host pypi.python.org --trusted-host=files.pythonhosted.org --no-cache-dir -r ./requirements.txt


COPY . .
COPY alembic.ini /app/alembic.ini

RUN ls -l

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]