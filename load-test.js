import http from "k6/http";
import { check } from "k6";

export const options = {
  scenarios: {
    chunk_uploads: {
      executor: "constant-arrival-rate",
      rate: 50,        // ✅ only 50 req/sec (safe)
      timeUnit: "1s",
      duration: "10s", // ✅ short test
      preAllocatedVUs: 50,
      maxVUs: 100,
    },
  },
};

export default function () {
  const payload = JSON.stringify({
    chunkId: `chunk-${__VU}-${__ITER}`,
    data: "x".repeat(1024),
  });

  const res = http.post(
    "http://localhost:3000/api/chunks/upload",
    payload,
    {
      headers: { "Content-Type": "application/json" },
    }
  );

  check(res, {
    "status 200": (r) => r.status === 200,
  });
}