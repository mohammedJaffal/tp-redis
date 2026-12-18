const express = require('express')
const { MongoClient } = require('mongodb')
const { createClient } = require('redis')

const app = express()
const mongo = new MongoClient(process.env.MONGO_URL || 'mongodb://127.0.0.1:27017')
const products = mongo.db('tp_redis').collection('products')
const redis = createClient({ url: process.env.REDIS_URL || 'redis://127.0.0.1:6379' })
redis.on('error', console.error)

async function seed(req, res) {
  const response = await fetch('https://dummyjson.com/products?limit=0')
  if (!response.ok) return res.status(502).json({ error: 'DummyJSON indisponible' })
  const data = await response.json()
  const result = await products.bulkWrite(data.products.map(product => ({
    updateOne: {
      filter: { id: product.id },
      update: { $setOnInsert: product },
      upsert: true
    }
  })))
  if (result.upsertedCount) await redis.incr('tp-redis:version')
  res.json({ inserted: result.upsertedCount })
}

app.get('/seed/products', seed)
app.post('/seed/products', seed)

app.get('/products', async (req, res) => {
  const start = performance.now()
  const { limit = '10', skip = '0' } = req.query
  const valid = n => typeof n === 'string' && /^\d+$/.test(n) && Number(n) <= 2147483647
  if (!valid(limit) || !valid(skip)) {
    return res.status(400).json({ error: 'limit et skip doivent être des entiers positifs ou nuls' })
  }

  const version = await redis.get('tp-redis:version') || '0'
  const key = 'tp-redis:' + version + ':' + req.originalUrl
  const cached = await redis.get(key)
  let data
  if (cached) {
    data = JSON.parse(cached)
  } else {
    data = await products.find({}, { projection: { _id: 0 } })
      .sort({ id: 1 }).skip(Number(skip)).limit(Number(limit)).toArray()
    await redis.set(key, JSON.stringify(data), { EX: 60 })
  }

  res.json({
    products: data,
    cache: cached ? 'HIT' : 'MISS',
    duration: Number((performance.now() - start).toFixed(3))
  })
})

async function start() {
  await mongo.connect()
  await redis.connect()
  await products.createIndex({ id: 1 }, { unique: true })
  app.listen(process.env.PORT || 3000)
}

start().catch(error => {
  console.error(error)
  process.exit(1)
})
