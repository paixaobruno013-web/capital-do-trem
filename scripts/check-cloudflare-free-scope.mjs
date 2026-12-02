import fs from "node:fs";

const configPath = "cloudflare/wrangler.toml";
if (!fs.existsSync(configPath)) {
  console.error("ERRO: configuração Wrangler ausente.");
  process.exit(1);
}
const config = fs.readFileSync(configPath, "utf8");

const forbidden = [
  ["R2", /^\s*\[\[r2_buckets\]\]\s*$/m],
  ["KV", /^\s*\[\[kv_namespaces\]\]\s*$/m],
  ["Durable Objects", /^\s*\[\[durable_objects\.bindings\]\]\s*$/m],
  ["Queues", /^\s*\[\[queues\.(?:producers|consumers)\]\]\s*$/m],
  ["Containers", /^\s*\[\[containers\]\]\s*$/m],
  ["Workers AI", /^\s*\[\[ai\]\]\s*$/m],
  ["Vectorize", /^\s*\[\[vectorize\]\]\s*$/m],
  ["Analytics Engine", /^\s*\[\[analytics_engine_datasets\]\]\s*$/m],
  ["Hyperdrive", /^\s*\[\[hyperdrive\]\]\s*$/m],
  ["Pipelines", /^\s*\[\[pipelines\]\]\s*$/m]
];
const enabled = forbidden.filter(([, pattern]) => pattern.test(config)).map(([name]) => name);
if (enabled.length) {
  console.error(`ERRO: recursos fora do escopo gratuito detectados: ${enabled.join(", ")}`);
  process.exit(1);
}

// Verifica os valores no arquivo completo: os cabeçalhos TOML podem ser
// indentados e as variáveis ficam no bloco [vars].
const d1Count = (config.match(/^\s*\[\[d1_databases\]\]\s*$/gm) || []).length;
if (d1Count !== 1 ||
    !/^database_name\s*=\s*"capital-do-trem"\s*$/m.test(config) ||
    !/^database_id\s*=\s*"[0-9a-f-]{36}"\s*$/mi.test(config)) {
  console.error("ERRO: deve existir exatamente um banco D1 conhecido e configurado.");
  process.exit(1);
}

const checks = [
  ["bloco do limitador", /^\s*\[\[ratelimits\]\]\s*$/m],
  ["nome do limitador", /^name\s*=\s*"API_RATE_LIMITER"\s*$/m],
  ["namespace do limitador", /^namespace_id\s*=\s*"\d+"\s*$/m],
  ["limite 240", /^\s*limit\s*=\s*240\s*$/m],
  ["período 60", /^\s*period\s*=\s*60\s*$/m],
  ["ambiente de produção", /^APP_ENV\s*=\s*"production"\s*$/m]
];
const missing = checks.filter(([, pattern]) => !pattern.test(config)).map(([name]) => name);
if (missing.length) {
  console.error(`ERRO: proteção de produção ou limitador nativo ausente/alterado: ${missing.join(", ")}.`);
  process.exit(1);
}
console.log("Plano conservador verificado: 1 D1, sem recursos adicionais tarifáveis no Worker, limitador 240/60 e APP_ENV=production.");
console.log("Atenção: esta verificação de configuração não é um teto financeiro global; monitore o uso no painel Cloudflare.");
