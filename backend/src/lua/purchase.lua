-- Atomic in single-threaded Redis: no two attempts overlap, so no oversell.
-- KEYS: 1=stock 2=buyers 3=start 4=end   ARGV: 1=userId 2=now(epoch ms)
local now     = tonumber(ARGV[2])
local startMs = tonumber(redis.call('GET', KEYS[3]))
local endMs   = tonumber(redis.call('GET', KEYS[4]))

if startMs == nil or endMs == nil or now < startMs or now > endMs then
  return 'NOT_ACTIVE'
end

-- ALREADY before SOLD_OUT: a prior winner is told they won even after sellout
if redis.call('SISMEMBER', KEYS[2], ARGV[1]) == 1 then
  return 'ALREADY'
end

local stock = tonumber(redis.call('GET', KEYS[1]))
if stock == nil or stock <= 0 then
  return 'SOLD_OUT'
end

redis.call('DECR', KEYS[1])
redis.call('SADD', KEYS[2], ARGV[1])
return 'SUCCESS'
