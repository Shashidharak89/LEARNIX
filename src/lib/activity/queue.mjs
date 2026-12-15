import { createHash, randomUUID } from "node:crypto";

export const shardCount = 16;
export const queueKey = (shard) => "learnix:activities:v1:" + shard;
export const enqueueScript = `
local time = redis.call('TIME')
local now = time[1]*1000 + math.floor(time[2]/1000)
local last = redis.call('GET', KEYS[2])
if last == ARGV[1] then return 0 end
if redis.call('LLEN', KEYS[1]) >= tonumber(ARGV[3]) then return -1 end
local event = cjson.decode(ARGV[2])
event.timestamp = now
event.sequence = redis.call('INCR', KEYS[3])
redis.call('RPUSH', KEYS[1], cjson.encode(event))
redis.call('SET', KEYS[2], ARGV[1], 'PX', 60000)
return 1`;

export function enqueue(redis, event) {
  const shard =
    createHash("sha256").update(event.userId).digest()[0] % shardCount;
  return redis.eval(
    enqueueScript,
    3,
    queueKey(shard),
    queueKey(shard) + ":last:" + event.userId,
    queueKey(shard) + ":sequence",
    event.pagePath,
    JSON.stringify({ ...event, activityId: randomUUID() }),
    2048,
  );
}
