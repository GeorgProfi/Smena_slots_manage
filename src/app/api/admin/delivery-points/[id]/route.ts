import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/db/admin";
import { requireAdmin } from "@/lib/auth/require-admin";

function normalizeName(name: string): string {
  return name.trim();
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const id = params.id?.trim();
    if (!id) {
      return NextResponse.json({ error: "Не указан id" }, { status: 400 });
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
      .update({ name, address, updated_at: new Date().toISOString() })
      .eq("id", id)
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
    if (!data) {
      return NextResponse.json({ error: "Точка не найдена" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Не удалось обновить точку";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const id = params.id?.trim();
    if (!id) {
      return NextResponse.json({ error: "Не указан id" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: point, error: fetchErr } = await admin
      .from("delivery_points")
      .select("id,name")
      .eq("id", id)
      .single();
    if (fetchErr || !point) {
      return NextResponse.json({ error: "Точка не найдена" }, { status: 404 });
    }

    const { data: usedEvents, error: evErr } = await admin
      .from("events")
      .select("id")
      .eq("title", point.name as string)
      .limit(1);
    if (evErr) throw evErr;
    if (Array.isArray(usedEvents) && usedEvents.length > 0) {
      return NextResponse.json(
        { error: "Нельзя удалить: есть слоты с этой точкой" },
        { status: 409 }
      );
    }

    const { error: delErr } = await admin.from("delivery_points").delete().eq("id", id);
    if (delErr) throw delErr;

    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Не удалось удалить точку";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}