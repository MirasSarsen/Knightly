"use client";
import { QRCodeSVG } from "qrcode.react";
import { useSyncExternalStore } from "react";
const subscribe = () => () => {};
export default function Actions({ number }: { number: string }) {
  const origin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "",
  );
  return (
    <>
      <div className="m-auto w-fit p-2 bg-white rounded-md">
        {origin && (
          <QRCodeSVG
            title="Проверить сертификат"
            value={origin + "/verify/" + number}
            size={136}
            level="M"
            marginSize={3}
          />
        )}
      </div>
      <p>Проверка по QR-коду · {origin}</p>
      <button
        type="button"
        disabled={!origin}
        className="action primary print:hidden"
        onClick={() => window.print()}
      >
        Печать / сохранить в PDF
      </button>
    </>
  );
}
