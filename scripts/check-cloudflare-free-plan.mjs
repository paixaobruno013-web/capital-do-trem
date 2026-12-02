import fs from "node:fs";

const config = fs.readFileSync("cloudflare/wrangler.toml", "utf8");
const forbidden = [
  ["R2", /^\s*\[\[r2_buckets\]\]/m],
  ["KV", /^\s*\[\[kv_namespaces\]\]/m],
  ["Durable Objects", /^\s*\[\[durable_objects\.bindings\]\]/m],
  ["Queues", /^\s*\[\[queues\./m],
  ["Containers", /^\s*\[\[containers\]\]/m],
  ["Workers AI", /^\s*\[\[ai\]/m],
  ["Vectorize", /^\s*\[\[vectorize\]\]/m],
  ["Analytics Engine", /^\s*\[\[analytics_engine_datasets\]\]/m],
  ["Hyperdrive", /^\s*\[\[hyperdrive\]\]/m],
  ["Pipelines", /^\s*\[\[pipelines\]\]/m]
];

for (const [name, pattern] of forbidden) {
  if (pattern.test(config)) {
    console.error("ERRO: recurso potencialmente cobrável/fora do escopo gratuito habilitado: " + name);
    process.exit(1);
  }
}

const d1Bindings = [...config.matchAll(/^\s*binding\s*=\s*"([^"]+)"/gm)];
if (d1Bindings.length !== 1 || d1Bindings[0][1] !== "DB") {
  console.error("ERRO: a segunda linha deve manter somente o binding D1 DB revisado.");
  process.exit(1);
}

const limit = config.match(/^\s*limit\s*=\s*(\d+)\s*$/m);
const period = config.match(/^\s*period\s*=\s*(\d+)\s*$/m);
if (!config.includes('name = "API_RATE_LIMITER"') || !limit || Number(limit[1]) > 240 || !period || Number(period[1]) !== 60) {
  console.error("ERRO: limitador de borda ausente ou acima do teto conservador de 240 chamadas/60s.");
  process.exit(1);
}

if (!config.includes('APP_ENV = "production"')) {
  console.error("ERRO: ambiente de produção precisa falhar fechado se o limitador não estiver configurado.");
  process.exit(1);
}

console.log("Plano gratuito: configuração sem R2/KV/DO/Queues/Containers/AI; um binding D1; limitador <= 240 chamadas/60s. Verificação estática aprovada.");
