run:

1. copy dulu envnya ke .env, kalau di linux
```
cp .env.example .env
```

kalau di windows tinggal copy rename aja ke .env

2. run, dari project root
```
docker-compose up --build -d

#atau

docker compose up --build -d
```

3. Kalau mau update changes (sync kode), down dulu:
```
docker-compose down

#atau

docker compose down
```

terus
```
docker-compose build (frontend/backend)
```

abis itu up lagi buat liat changes:
```
docker-compose up -d
```