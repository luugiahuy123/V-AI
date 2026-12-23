function base64UrlToArrayBuffer(base64Url: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    Boolean(navigator.credentials?.get) &&
    window.isSecureContext
  );
}

/**
 * Chuyển đổi PublicKeyCredentialRequestOptions từ User Service sang WebAuthn API
 * và trả về credential JSON đã encode base64url để verify trên Backend.
 */
export async function runPasskeyLoginAssertion(
  rawPublicKey: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (!isWebAuthnSupported()) {
    throw new Error(
      'Trình duyệt hoặc địa chỉ hiện tại (HTTP không phải HTTPS/localhost) chưa hỗ trợ xác thực Passkey.',
    );
  }

  const publicKeyOptions: PublicKeyCredentialRequestOptions = {
    ...(rawPublicKey as unknown as PublicKeyCredentialRequestOptions),
    challenge: base64UrlToArrayBuffer(String(rawPublicKey.challenge ?? '')),
    allowCredentials: Array.isArray(rawPublicKey.allowCredentials)
      ? rawPublicKey.allowCredentials.map((cred) => {
          const item = cred as { id: string; type?: PublicKeyCredentialType; transports?: AuthenticatorTransport[] };
          return {
            ...item,
            type: item.type ?? 'public-key',
            id: base64UrlToArrayBuffer(String(item.id)),
          };
        })
      : undefined,
  };

  const credential = (await navigator.credentials.get({
    publicKey: publicKeyOptions,
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Người dùng đã hủy hoặc không chọn Passkey.');
  }

  const response = credential.response as AuthenticatorAssertionResponse;

  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment ?? null,
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      authenticatorData: arrayBufferToBase64Url(response.authenticatorData),
      clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
      signature: arrayBufferToBase64Url(response.signature),
      userHandle: response.userHandle ? arrayBufferToBase64Url(response.userHandle) : null,
    },
  };
}
