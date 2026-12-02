import fs from "node:fs";

const configPath = "cloudflare/wrangler.toml";
if (!fs.existsSync(configPath)) {
  console.error("ERRO: configuração Wrangler ausente.");
  process.exit(1);
}
const config = fs.readFileSync(configPath, "utf8");
const lines = config.split(/\r?\n/);

// Lê uma seção TOML até o próximo cabeçalho. Evita que $ em regex
// multiline encerre a captura na primeira linha vazia.
function section(header) {
  const start = lines.findIndex(line => line.trim() === header);
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && !/^\s*\[/.test(lines[end])) end++;
  return lines.slice(start + 1, end).join("\n");
}
function has(sectionText, pattern) {
  return sectionText !== null && pattern.test(sectionText);
}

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

const d1Count = lines.filter(line => line.trim() === "[[d1_databases]]").length;
const d1 = section("[[d1_databases]]");
if (d1Count !== 1 ||
    !has(d1, /^database_name\s*=\s*"capital-do-trem"\s*$/m) ||
    !has(d1, /^database_id\s*=\s*"[0-9a-f-]{36}"\s*$/mi)) {
  console.error("ERRO: deve existir exatamente um banco D1 conhecido e configurado.");
  process.exit(1);
}

const limiter = section("[[ratelimits]]");
const simple = section("[ratelimits.simple]");
const vars = section("[vars]");
if (!has(limiter, /^name\s*=\s*"API_RATE_LIMITER"\s*$/m) ||
    !has(limiter, /^namespace_id\s*=\s*"\d+"\s*$/m) ||
    !has(simple, /^limit\s*=\s*240\s*$/m) ||
    !has(simple, /^period\s*=\s*60\s*$/m) ||
    !has(vars, /^APP_ENV\s*=\s*"production"\s*$/m)) {
  console.error("ERRO: proteção de produção ou limitador nativo ausente/alterado.");
  process.exit(1);
}
console.log("Plano conservador verificado: 1 D1, sem recursos adicionais tarifáveis no Worker, limitador 240/60 e APP_ENV=production.");
console.log("Atenção: esta verificação de configuração não é um teto financeiro global; monitore o uso no painel Cloudflare.");
