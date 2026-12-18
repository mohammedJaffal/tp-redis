# TP Redis

API Express qui stocke les produits de DummyJSON dans MongoDB et met les pages en cache dans Redis.

## Lancement

Avec Node.js 22+, MongoDB et Redis démarrés en local, exécuter dans le dossier du projet

```sh
npm ci
npm start
```

Les variables facultatives `MONGO_URL`, `REDIS_URL` et `PORT` permettent de changer les adresses locales et le port HTTP (3000 par défaut).

## Test

```sh
curl http://localhost:3000/seed/products
curl http://localhost:3000/seed/products
curl 'http://localhost:3000/products?limit=2&skip=0'
curl 'http://localhost:3000/products?limit=2&skip=0'
```

- GET ou POST `/seed/products` insère uniquement les produits absents grâce à leur identifiant unique. Le deuxième appel renvoie `{"inserted":0}` si le catalogue reste inchangé.
- GET `/products` renvoie les produits triés par identifiant. Par défaut, `limit=10` et `skip=0`. Avec `limit=0`, tous les produits après le décalage sont renvoyés.
- Le premier appel à une URL lit MongoDB (`MISS`). Le suivant lit Redis (`HIT`). Chaque URL complète a sa propre entrée pendant 60 secondes. Une nouvelle insertion invalide les pages précédentes.
- `duration` mesure le temps de traitement de chaque requête en millisecondes.
