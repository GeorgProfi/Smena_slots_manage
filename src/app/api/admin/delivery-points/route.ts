import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/db/admin";
import { requireAdmin } from "@/lib/auth/require-admin";
import { asRows } from "@/lib/db/query";

function normalizeName(name: string): string {
  return name.trim();
}

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("delivery_points")
      .select("id,name,address,created_at,updated_at")
      .order("name", { ascending: true });
    if (error) throw error;

    return NextResponse.json(asRows(data));
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Не удалось загрузить точки доставки";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? normalizeName(body.name) : "";
    const address = typeof body.address === "string" ? body.address.trim() : "";

    if (!name) {
      return NextResponse.json({ error: "Укажите название точки" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("delivery_points")
      .insert({ name, address })
      .select("id,name,address,created_at,updated_at")
      .single();
    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Точка с таким названием уже существует" },
          { status: 409 }
        );
      }
      throw error;
    }

    return NextResponse.json(data);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Не удалось создать точку";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}