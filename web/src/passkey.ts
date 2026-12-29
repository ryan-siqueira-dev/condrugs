// WebAuthn PRF protects local access. The server still checks its device token.
export type ProtectedDevice = {
  id: "current";
  proof: string; // random local version, never the server token
  credential: ArrayBuffer;
  input: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
  encrypted: ArrayBuffer;
};
const nonce = () => crypto.getRandomValues(new Uint8Array(32));
export const supportsPasskey = () =>
  window.isSecureContext &&
  !/^[\d.]+$|^\[/.test(location.hostname) &&
  !!window.PublicKeyCredential &&
  !!navigator.credentials;

async function wrappingKey(
  credential: ArrayBuffer,
  input: Uint8Array<ArrayBuffer>,
) {
  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: nonce(),
      allowCredentials: [{ type: "public-key", id: credential }],
      userVerification: "required",
      extensions: {
        prf: { eval: { first: input } },
      } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  const result = assertion?.getClientExtensionResults() as
    { prf?: { results?: { first: ArrayBuffer } } } | undefined;
  const raw = result?.prf?.results?.first;
  if (!raw) throw Error("PRF indisponível");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function protect(payload: string): Promise<ProtectedDevice> {
  const created = (await navigator.credentials.create({
    publicKey: {
      rp: { name: "Journal" },
      user: {
        id: nonce(),
        name: "Diário privado",
        displayName: "Diário privado",
      },
      challenge: nonce(),
      pubKeyCredParams: [-7, -257].map((alg) => ({ type: "public-key", alg })),
      authenticatorSelection: {
        userVerification: "required",
        residentKey: "preferred",
      },
      extensions: { prf: {} } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  if (!created) throw Error();
  const credential = created.rawId;
  const input = nonce();
  const key = await wrappingKey(credential, input);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(payload),
  );
  return {
    id: "current",
    proof: crypto.randomUUID(),
    credential,
    input,
    iv,
    encrypted,
  };
}
export async function reveal(saved: ProtectedDevice) {
  const key = await wrappingKey(saved.credential, saved.input);
  return JSON.parse(
    new TextDecoder().decode(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: saved.iv },
        key,
        saved.encrypted,
      ),
    ),
  ) as { proof: string; local: string; remote: string; salt: string };
}
