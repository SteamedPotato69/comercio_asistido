import { test } from "node:test";
import assert from "node:assert/strict";
import { generarClave, leerBloqueConfigWeb, validarClave } from "../scripts/comun.js";

const BLOQUE = `// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
const firebaseConfig = {
  apiKey: "AIzaSyFAKE-fake_fake",
  authDomain: "comercio-asistido-1a2b3.firebaseapp.com",
  projectId: "comercio-asistido-1a2b3",
  storageBucket: "comercio-asistido-1a2b3.firebasestorage.app",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef0123456789",
  measurementId: "G-XXXX"
};
const app = initializeApp(firebaseConfig);`;

test("lee el bloque firebaseConfig tal como lo muestra la consola", () => {
  const c = leerBloqueConfigWeb(BLOQUE);
  assert.equal(c.projectId, "comercio-asistido-1a2b3");
  assert.equal(c.appId, "1:123456789012:web:abcdef0123456789");
  assert.equal(c.storageBucket, "comercio-asistido-1a2b3.firebasestorage.app");
  assert.equal((c as Record<string, string>).measurementId, undefined);
});

test("acepta comillas simples y claves entre comillas", () => {
  const c = leerBloqueConfigWeb(`{ 'apiKey': 'k', "authDomain": "d", projectId: 'p', messagingSenderId: '1', appId: 'a' }`);
  assert.equal(c.apiKey, "k");
  assert.equal(c.storageBucket, "");
});

test("avisa qué falta si el bloque está incompleto", () => {
  assert.throws(() => leerBloqueConfigWeb(`{ apiKey: "k" }`), /faltan: authDomain, projectId/);
});

test("valida la forma de la clave de la cuenta de servicio", () => {
  const ok = JSON.stringify({ type: "service_account", project_id: "p", client_email: "x@p.iam.gserviceaccount.com", private_key: "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n" });
  assert.equal(validarClave(ok).project_id, "p");
  assert.throws(() => validarClave("{}"), /no parece/);
  assert.throws(() => validarClave("no json"), /JSON/);
});

test("contraseñas legibles de 14 caracteres y distintas", () => {
  const a = generarClave();
  assert.match(a, /^[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}$/);
  assert.doesNotMatch(a, /[01OIl]/);
  assert.notEqual(a, generarClave());
});
