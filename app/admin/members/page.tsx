import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import MemberDirectoryClient, { type DirectoryMember } from "./member-directory-client";

type MemberRow = {
  id: string;
  user_id: string;
  member_number: string | null;
  created_at: string;
};

type ProfileRow = {
  id: string;
  full_name: string;
  student_number: string;
  programme: string;
  academic_year: string;
  phone: string | null;
};

type MembershipRow = {
  id: string;
  member_id: string;
  status: string;
  term_id: string | null;
  created_at: string;
};

type TermRow = {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string;
};

type PaymentRow = {
  id: string;
  membership_id: string;
  status: string;
  amount: number;
  payment_method: string;
  created_at: string;
};

export const metadata = {
  title: "Members | SCI4O Connect",
};

export default async function AdminMembersPage() {
  await connection();
  const supabase = await createClient();

  const { data: memberData, error: membersError } = await supabase
    .from("members")
    .select("id, user_id, member_number, created_at")
    .order("created_at", { ascending: false });

  if (membersError) {
    console.error("Member directory lookup failed:", membersError);
    throw new Error("Unable to load the member directory.");
  }

  const members = (memberData ?? []) as MemberRow[];
  if (members.length === 0) return <MemberDirectoryClient members={[]} />;

  const userIds = [...new Set(members.map((member) => member.user_id))];
  const memberIds = members.map((member) => member.id);

  const [profileResult, membershipResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, student_number, programme, academic_year, phone")
      .in("id", userIds),
    supabase
      .from("memberships")
      .select("id, member_id, status, term_id, created_at")
      .in("member_id", memberIds)
      .order("created_at", { ascending: false }),
  ]);

  if (profileResult.error) {
    console.error("Member profiles lookup failed:", profileResult.error);
    throw new Error("Unable to load member profile details.");
  }
  if (membershipResult.error) {
    console.error("Membership history lookup failed:", membershipResult.error);
    throw new Error("Unable to load membership history.");
  }

  const profiles = (profileResult.data ?? []) as ProfileRow[];
  const memberships = (membershipResult.data ?? []) as MembershipRow[];
  const membershipIds = memberships.map((membership) => membership.id);
  const termIds = [...new Set(memberships.map((membership) => membership.term_id).filter((id): id is string => Boolean(id)))];

  const [termResult, paymentResult] = await Promise.all([
    termIds.length
      ? supabase.from("membership_terms").select("id, name, starts_on, ends_on").in("id", termIds)
      : Promise.resolve({ data: [], error: null }),
    membershipIds.length
      ? supabase.from("payments").select("id, membership_id, status, amount, payment_method, created_at").in("membership_id", membershipIds).order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (termResult.error) {
    console.error("Membership terms lookup failed:", termResult.error);
    throw new Error("Unable to load membership term details.");
  }
  if (paymentResult.error) {
    console.error("Payment history lookup failed:", paymentResult.error);
    throw new Error("Unable to load payment history.");
  }

  const termById = new Map(((termResult.data ?? []) as TermRow[]).map((term) => [term.id, term]));
  const paymentsByMembership = new Map<string, PaymentRow[]>();
  for (const payment of (paymentResult.data ?? []) as PaymentRow[]) {
    const list = paymentsByMembership.get(payment.membership_id) ?? [];
    list.push(payment);
    paymentsByMembership.set(payment.membership_id, list);
  }

  const membershipsByMember = new Map<string, DirectoryMember["history"]>();
  for (const membership of memberships) {
    const list = membershipsByMember.get(membership.member_id) ?? [];
    list.push({
      id: membership.id,
      status: membership.status,
      term: membership.term_id ? termById.get(membership.term_id) ?? null : null,
      payments: (paymentsByMembership.get(membership.id) ?? []).map((payment) => ({
        id: payment.id,
        status: payment.status,
        amount: Number(payment.amount),
        payment_method: payment.payment_method,
        created_at: payment.created_at,
      })),
    });
    membershipsByMember.set(membership.member_id, list);
  }

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const directoryMembers: DirectoryMember[] = members.map((member) => {
    const profile = profileById.get(member.user_id);
    return {
      id: member.id,
      memberNumber: member.member_number,
      createdAt: member.created_at,
      fullName: profile?.full_name ?? "Profile unavailable",
      studentNumber: profile?.student_number ?? "",
      programme: profile?.programme ?? "",
      academicYear: profile?.academic_year ?? "",
      phone: profile?.phone ?? "",
      history: membershipsByMember.get(member.id) ?? [],
    };
  });

  return <MemberDirectoryClient members={directoryMembers} />;
}
