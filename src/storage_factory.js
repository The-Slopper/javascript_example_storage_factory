/**
 * Factory Method pattern — delegating object creation to subclasses.
 *
 * Factory Method defines an interface for creating objects but lets
 * subclasses decide which class to instantiate. The pattern promotes
 * loose coupling by eliminating the need to bind application-specific
 * classes into the code.
 *
 * Note: a static registry (used below) is a common variation called
 * "Parameterized Factory" — it shares the intent but is not strictly
 * the GoF Factory Method. Both variations are shown here.
 *
 * Reference: Design Patterns — GoF (1994), p. 107
 */

'use strict';

// ---------------------------------------------------------------------------
// Product interface
// ---------------------------------------------------------------------------

class StorageAdapter {
  async read(key) { throw new Error('Not implemented'); }
  async write(key, value) { throw new Error('Not implemented'); }
  async delete(key) { throw new Error('Not implemented'); }
}

// ---------------------------------------------------------------------------
// Concrete products
// ---------------------------------------------------------------------------

class MemoryAdapter extends StorageAdapter {
  constructor() {
    super();
    this._store = new Map();
  }

  async read(key) { return this._store.get(key) ?? null; }
  async write(key, value) { this._store.set(key, value); }
  async delete(key) { this._store.delete(key); }
}

class RedisAdapter extends StorageAdapter {
  constructor(client) {
    super();
    this._client = client;
  }

  async read(key) { return this._client.get(key); }
  async write(key, value) { await this._client.set(key, JSON.stringify(value)); }
  async delete(key) { await this._client.del(key); }
}

class S3Adapter extends StorageAdapter {
  constructor(client, bucket) {
    super();
    this._client = client;
    this._bucket = bucket;
  }

  async read(key) {
    const res = await this._client.getObject({ Bucket: this._bucket, Key: key }).promise();
    return JSON.parse(res.Body.toString());
  }

  async write(key, value) {
    await this._client.putObject({
      Bucket: this._bucket,
      Key: key,
      Body: JSON.stringify(value),
      ContentType: 'application/json',
    }).promise();
  }

  async delete(key) {
    await this._client.deleteObject({ Bucket: this._bucket, Key: key }).promise();
  }
}

// ---------------------------------------------------------------------------
// Factory (parameterized variant with a registry)
// ---------------------------------------------------------------------------

class StorageFactory {
  static _registry = new Map([
    ['memory', (config) => new MemoryAdapter()],
    ['redis',  (config) => new RedisAdapter(config.client)],
    ['s3',     (config) => new S3Adapter(config.client, config.bucket)],
  ]);

  static register(type, creator) {
    this._registry.set(type, creator);
  }

  static create(type, config = {}) {
    const creator = this._registry.get(type);
    if (!creator) {
      throw new Error(`Unknown storage adapter: ${type}`);
    }
    return creator(config);
  }
}

module.exports = { StorageAdapter, MemoryAdapter, RedisAdapter, S3Adapter, StorageFactory };
