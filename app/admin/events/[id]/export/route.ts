
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type AttendanceRecord = {
  checked_in_at: string;
  members: {
    member_number: string;
    user_id: string;
  } | null;
};

type Profile = {
  id: string;
  full_name: string | null;
  student_number: string | null;
  programme: string | null;
};

function escapeCsv(value: unknown) {
  let text = String(value ?? "");

  // Prevent spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "You must be signed in to export attendance." },
      { status: 401 }
    );
  }

  // Verify that the signed-in user is an administrator.
  const { data: adminRole, error: adminError } = await supabase
    .from("admin_roles")
    .select("user_id, role")
    .eq("user_id", user.id)
    .in("role", ["admin", "super_admin"])
    .maybeSingle();

  if (adminError || !adminRole) {
    return NextResponse.json(
      { error: "You do not have permission to export attendance." },
      { status: 403 }
    );
  }

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, title")
    .eq("id", id)
    .maybeSingle();

  if (eventError || !event) {
    return NextResponse.json(
      { error: "Event not found or access denied." },
      { status: 404 }
    );
  }

  const { data: attendanceData, error: attendanceError } = await supabase
    .from("event_attendance")
    .select("checked_in_at, members!inner(member_number, user_id)")
    .eq("event_id", id)
    .order("checked_in_at", { ascending: true });

  if (attendanceError) {
    console.error("Attendance export failed:", attendanceError);

    return NextResponse.json(
      { error: "Unable to retrieve attendance records." },
      { status: 500 }
    );
  }

  const attendance = (attendanceData ?? []) as unknown as AttendanceRecord[];

  const profileIds = attendance
    .map((record) => record.members?.user_id)
    .filter((value): value is string => Boolean(value));

  const { data: profiles, error: profilesError } = profileIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name, student_number, programme")
        .in("id", profileIds)
    : { data: [], error: null };

  if (profilesError) {
    console.error("Profile export failed:", profilesError);

    return NextResponse.json(
      { error: "Unable to retrieve member profiles." },
      { status: 500 }
    );
  }

  const profileMap = new Map(
    ((profiles ?? []) as Profile[]).map((profile) => [
      profile.id,
      profile,
    ])
  );

  const headers = [
    "Member Number",
    "Full Name",
    "Student Number",
    "Programme",
    "Checked In At",
  ];

  const rows = attendance.map((record) => {
    const member = record.members;
    const profile = member
      ? profileMap.get(member.user_id)
      : undefined;

    return [
      member?.member_number ?? "",
      profile?.full_name ?? "SCI4O member",
      profile?.student_number ?? "",
      profile?.programme ?? "",
      new Date(record.checked_in_at).toISOString(),
    ];
  });

  const csv = [
    headers.map(escapeCsv).join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\r\n");

  const safeTitle =
    event.title
      .replace(/[^a-z0-9-_]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "event";

  return new Response("\uFEFF" + csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeTitle}-attendance.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
