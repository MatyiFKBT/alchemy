import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { HttpServerRequest } from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import { Bucket } from "./bucket.ts";

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, OPTIONS",
  "access-control-allow-headers": "content-type",
};

export default Cloudflare.Worker(
  "Worker",
  { main: import.meta.url },
  Effect.gen(function* () {
    const bucket = yield* Cloudflare.R2.ReadWriteBucket(Bucket);

    return {
      fetch: Effect.gen(function* () {
        const request = yield* HttpServerRequest;
        const key = request.url.split("/").pop()!;

        if (request.method === "OPTIONS") {
          return HttpServerResponse.empty({ status: 204, headers: corsHeaders });
        }

        if (request.method === "PUT") {
          const body = yield* request.stream.pipe(Stream.decodeText, Stream.mkString);
          yield* bucket.put(key, body, {
            contentLength: new TextEncoder().encode(body).byteLength,
          });
          return HttpServerResponse.empty({ status: 201, headers: corsHeaders });
        }

        if (request.method !== "GET") {
          return HttpServerResponse.text("Method not allowed", {
            status: 405,
            headers: corsHeaders,
          });
        }

        const object = yield* bucket.get(key);
        if (object === null) {
          return HttpServerResponse.text("Not found", {
            status: 404,
            headers: corsHeaders,
          });
        }

        const text = yield* object.text();
        return HttpServerResponse.text(text, { headers: corsHeaders });
      }).pipe(
        Effect.catchTag("R2Error", (error) =>
          Effect.succeed(
            HttpServerResponse.text(error.message, {
              status: 500,
              headers: corsHeaders,
            }),
          ),
        ),
      ),
    };
  }).pipe(Effect.provide(Cloudflare.R2.ReadWriteBucketBinding)),
);
