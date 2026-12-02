import fs from "node:fs";

const configPath = "cloudflare/wrangler.toml";
if (!fs.existsSync(configPath)) {
  console.error("ERRO: configuração Wrangler ausente.");
  process.exit(1);
}
const config = fs.readFileSync(configPath, "utf8");
const forbidden = [
  ["R2", /^\s*\[\[r2_buckets\]\]/m],
  ["KV", /^\s*\[\[kv_namespaces\]\]/m],
  ["Durable Objects", /^\s*\[\[durable_objects\.bindings\]\]/m],
  ["Queues", /^\s*\[\[queues\.(?:producers|consumers)\]\]/m],
  ["Containers", /^\s*\[\[containers\]\]/m],
  ["Workers AI", /^\s*\[\[ai\]\]/m],
  ["Vectorize", /^\s*\[\[vectorize\]\]/m],
  ["Analytics Engine", /^\s*\[\[analytics_engine_datasets\]\]/m],
  ["Hyperdrive", /^\s*\[\[hyperdrive\]\]/m],
  ["Pipelines", /^\s*\[\[pipelines\]\]/m]
];
const enabled = forbidden.filter(([, pattern]) => pattern.test(config)).map(([name]) => name);
if (enabled.length) {
  console.error(`ERRO: recursos fora do escopo gratuito detectados: ${enabled.join(", ")}`);
  process.exit(1);
}
const d1 = [...config.matchAll(/^\s*\[\[d1_databases\]\]\s*$/gm)];
if (d1.length !== 1 || !/^database_name\s*=\s*"capital-do-trem"\s*$/m.test(config) ||
    !/^database_id\s*=\s*"[0-9a-f-]{36}"\s*$/mi.test(config)) {
  console.error("ERRO: deve existir exatamente um banco D1 conhecido e configurado.");
  process.exit(1);
}
const limiter = config.match(/^\s*\[\[ratelimits\]\]([\s\S]*?)(?=^\s*\[\[|\s*\[vars\]|$)/m)?.[1] || "";
const simple = config.match(/^\s*\[ratelimits\.simple\]([\s\S]*?)(?=^\s*\[|$)/m)?.[1] || "";
if (!/^name\s*=\s*"API_RATE_LIMITER"\s*$/m.test(limiter) ||
    !/^namespace_id\s*=\s*"\d+"\s*$/m.test(limiter) ||
    !/^limit\s*=\s*240\s*$/m.test(simple) ||
    !/^period\s*=\s*60\s*$/m.test(simple) ||
    !/^APP_ENV\s*=\s*"production"\s*$/m.test(config)) {
  console.error("ERRO: proteção de produção ou limitador nativo ausente/alterado.");
  process.exit(1);
}
console.log("Plano conservador verificado: 1 D1, sem recursos adicionais tarifáveis no Worker, limitador 240/60 e APP_ENV=production.");
console.log("Atenção: esta verificação de configuração não é um teto financeiro global; monitore o uso no painel Cloudflare.");
