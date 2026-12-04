
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function verifyAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, user: null, isAdmin: false };
  }

  const { data: adminRole, error } = await supabase
    .from("admin_roles")
    .select("role")
    .eq("user_id", user.id)
    .in("role", ["admin", "super_admin"])
    .maybeSingle();

  return {
    supabase,
    user,
    isAdmin: !error && Boolean(adminRole),
  };
}

export async function createEvent(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const eventDate = String(formData.get("event_date") ?? "");
  const venue = String(formData.get("venue") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!title || !eventDate) {
    redirect("/admin/events?notice=event-invalid");
  }

  const { supabase, user, isAdmin } = await verifyAdmin();

  if (!user) redirect("/login");
  if (!isAdmin) redirect("/admin?notice=unauthorized");

  const { error } = await supabase.from("events").insert({
    title,
    event_date: eventDate,
    venue: venue || null,
    description: description || null,
    created_by: user.id,
  });

  if (error) {
    console.error("Event creation failed:", error);
    redirect("/admin/events?notice=event-create-failed");
  }

  revalidatePath("/admin/events");
  redirect("/admin/events?notice=event-created");
}

export async function toggleEventCheckIn(formData: FormData) {
  const eventId = String(formData.get("event_id") ?? "");
  const nextStatus = String(formData.get("is_open") ?? "");

  if (!eventId || !["true", "false"].includes(nextStatus)) {
    redirect("/admin/events?notice=event-update-failed");
  }

  const { supabase, user, isAdmin } = await verifyAdmin();

  if (!user) redirect("/login");
  if (!isAdmin) redirect("/admin?notice=unauthorized");

  const { error } = await supabase
    .from("events")
    .update({ is_open: nextStatus === "true" })
    .eq("id", eventId);

  if (error) {
    console.error("Event update failed:", error);
    redirect("/admin/events?notice=event-update-failed");
  }

  revalidatePath("/admin/events");
  revalidatePath(`/admin/events/${eventId}`);
  redirect("/admin/events?notice=event-updated");
}

export async function checkInMember(eventId: string, qrToken: string) {
  const { supabase, user, isAdmin } = await verifyAdmin();

  if (!user) {
    return {
      success: false,
      message: "Your session has expired. Please sign in again.",
    };
  }

  if (!isAdmin) {
    return {
      success: false,
      message: "You do not have permission to record attendance.",
    };
  }

  if (!eventId || !qrToken) {
    return {
      success: false,
      message: "Invalid event or QR code.",
    };
  }

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, title, is_open")
    .eq("id", eventId)
    .maybeSingle();

  if (eventError || !event) {
    return { success: false, message: "Event not found." };
  }

  if (!event.is_open) {
    return {
      success: false,
      message: "Check-in is currently closed for this event.",
    };
  }

  const { data: member, error: memberError } = await supabase
    .from("members")
    .select("id, member_number, user_id")
    .eq("qr_token", qrToken)
    .maybeSingle();

  if (memberError || !member) {
    return {
      success: false,
      message: "This QR code does not belong to a recognised SCI4O member.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", member.user_id)
    .maybeSingle();

  const { error: attendanceError } = await supabase
    .from("event_attendance")
    .insert({
      event_id: eventId,
      member_id: member.id,
      checked_in_by: user.id,
    });

  if (attendanceError) {
    if (attendanceError.code === "23505") {
      return {
        success: false,
        alreadyCheckedIn: true,
        message: `${profile?.full_name ?? "This member"} has already checked in.`,
        memberName: profile?.full_name ?? "SCI4O member",
        memberNumber: member.member_number,
      };
    }

    console.error("Attendance recording failed:", attendanceError);

    return {
      success: false,
      message: "Could not record attendance. Please try again.",
    };
  }

  revalidatePath(`/admin/events/${eventId}`);

  return {
    success: true,
    message: "Attendance recorded successfully.",
    memberName: profile?.full_name ?? "SCI4O member",
    memberNumber: member.member_number,
  };
}
