import fs from "node:fs";
import assert from "node:assert/strict";

const source = fs.readFileSync("cloudflare/src/index.js", "utf8");
const start = source.indexOf("async function groupChatRoute(");
const end = source.indexOf("\nasync function ", start + 1);
assert.ok(start >= 0 && end > start, "rota do chat de grupo deve existir");
const route = source.slice(start, end);
const getStart = route.indexOf('if (request.method === "GET")');
const postStart = route.indexOf('if (request.method === "POST")');
const membershipWrite = route.indexOf('INSERT INTO chat_group_members');
assert.ok(getStart >= 0 && postStart > getStart, "GET e POST do chat devem existir");
assert.ok(membershipWrite > postStart, "a atualização de participação deve ocorrer somente no POST");
const getRoute = route.slice(getStart, postStart);
// O GET pode consultar a tabela de membros por JOIN; o que não pode é
// executar INSERT, UPDATE ou DELETE nela durante cada atualização do chat.
assert.ok(!/(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+chat_group_members/i.test(getRoute),
  "GET do chat não deve gravar participação no D1");
console.log("Economia D1: leitura do chat pode consultar membros, mas não executa escrita de participação; escrita fica restrita ao envio.");
