import { NextResponse, type NextRequest } from "next/server";
import { filasPendientes, publicarFila } from "@/lib/social/cola";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Publicador programado de FB + IG en Vercel.
 *
 * Reemplaza a la Scheduled Function de Netlify
 * (netlify/functions/publicar-posts.mts). El horario está en vercel.json:
 * cada 15 min, de 08–11 y 15–20 hora Argentina (11–14 y 18–23 UTC).
 *
 * - CRON_SECRET: Vercel lo manda como `Authorization: Bearer <CRON_SECRET>`.
 * - CRONS_EN_VERCEL: mientras la función de Netlify siga corriendo, esta
 *   ruta no publica nada (si corrieran las dos, cada post saldría dos veces).
 *   Se prende con CRONS_EN_VERCEL=true cuando se apague Netlify.
 */
export async function GET(request: NextRequest) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET no configurado" }, { status: 500 });
  }
  if (request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (process.env.CRONS_EN_VERCEL !== "true") {
    return NextResponse.json({ ok: true, omitido: true, motivo: "CRONS_EN_VERCEL apagado" });
  }

  const ahora = new Date().toISOString();
  const filas = await filasPendientes(ahora);

  await Promise.all(
    filas.flatMap((fila) => [publicarFila(fila, "fb"), publicarFila(fila, "ig")])
  );

  return NextResponse.json({ ok: true, procesadas: filas.length });
}
