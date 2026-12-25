import type { FastifyInstance } from "fastify";
import { fromNodeHeaders } from "better-auth/node";

export function registerAuthRoutes(app: FastifyInstance): void {
  // Proxies all Better Auth endpoints (sign-up, sign-in, sessions, organizations,
  // invitations) by rebuilding a Fetch Request from Fastify's request and copying
  // the response status, headers and Set-Cookie values back.
  app.route({
    method: ["GET", "POST"],
    url: "/api/auth/*",
    handler: async (request, reply) => {
      const url = new URL(request.url, `http://${request.headers.host ?? "localhost"}`);
      const headers = fromNodeHeaders(request.headers);
      const init: RequestInit = { method: request.method, headers };

      if (request.method !== "GET" && request.method !== "HEAD" && request.body !== undefined) {
        if (typeof request.body === "string") {
          init.body = request.body;
        } else if (Buffer.isBuffer(request.body)) {
          init.body = new Uint8Array(request.body);
        } else {
          init.body = JSON.stringify(request.body);
        }
      }

      const response = await app.auth.handler(new Request(url, init));
      reply.status(response.status);

      response.headers.forEach((value, key) => {
        if (key === "set-cookie") return;
        reply.header(key, value);
      });
      const cookies = response.headers.getSetCookie();
      if (cookies.length > 0) {
        reply.header("set-cookie", cookies);
      }

      const body = await response.arrayBuffer();
      if (body.byteLength === 0) {
        return reply.send();
      }
      return reply.send(Buffer.from(body));
    },
  });
}
