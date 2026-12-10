import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  identityProviderAccounts,
  organizationMemberships,
  organizations,
  plans,
  roles,
  subscriptions,
  users,
} from '../db/schema.ts';
import { BUILTIN_ROLE_TEMPLATES } from '../shared/capabilities.ts';

let plansSeeded = false;

export async function ensureBaselinePlans() {
  if (plansSeeded) return;
  try {
    const existing = await db.select().from(plans);
    if (existing.length === 0) {
      await db
        .insert(plans)
        .values([
          {
            slug: 'free',
            nameFa: 'رایگان',
            nameEn: 'Free Starter',
            targetFa: 'مناسب کلاس‌های کوچک و شروع سریع',
            targetEn: 'For independent educators starting small classrooms',
            monthlyToman: 0,
            annualToman: 0,
            maxParticipants: 25,
            maxDurationMinutes: 45,
            maxMembers: 3,
            recordingAllowed: false,
            storageQuotaMb: 250,
            aiMonthlyCredits: 2,
            breakoutAllowed: false,
            whiteboardProAllowed: true,
            isActive: true,
          },
          {
            slug: 'pro_educator',
            nameFa: 'مدرس حرفه‌ای',
            nameEn: 'Pro Educator',
            targetFa: 'مناسب دوره‌ها، کارگاه‌ها و وبینارهای تخصصی',
            targetEn: 'For active educators hosting live classes and ticketed webinars',
            monthlyToman: 490000,
            annualToman: 4704000,
            maxParticipants: 250,
            maxDurationMinutes: 240,
            maxMembers: 15,
            recordingAllowed: true,
            storageQuotaMb: 5120,
            aiMonthlyCredits: 25,
            breakoutAllowed: true,
            whiteboardProAllowed: true,
            isActive: true,
          },
          {
            slug: 'institute',
            nameFa: 'آموزشگاه و سازمان',
            nameEn: 'Training Institute',
            targetFa: 'مناسب آموزشگاه‌ها، بلیت‌فروشی وبینار و تیم‌های چندمدرسی',
            targetEn: 'For training institutes with ticketing, custom RBAC, and API integrations',
            monthlyToman: 1490000,
            annualToman: 14304000,
            maxParticipants: 1000,
            maxDurationMinutes: 720,
            maxMembers: 150,
            recordingAllowed: true,
            storageQuotaMb: 25600,
            aiMonthlyCredits: 120,
            breakoutAllowed: true,
            whiteboardProAllowed: true,
            isActive: true,
          },
        ])
        .onConflictDoNothing();
    } else {
      await db
        .update(plans)
        .set({
          targetFa: 'مناسب دوره‌ها، کارگاه‌ها و وبینارهای تخصصی',
          targetEn: 'For active educators hosting live classes and ticketed webinars',
          maxParticipants: 250,
        })
        .where(eq(plans.slug, 'pro_educator'));
      await db
        .update(plans)
        .set({
          targetFa: 'مناسب آموزشگاه‌ها، بلیت‌فروشی وبینار و تیم‌های چندمدرسی',
          targetEn: 'For training institutes with ticketing, custom RBAC, and API integrations',
          maxParticipants: 1000,
          maxMembers: 150,
        })
        .where(eq(plans.slug, 'institute'));
    }
    plansSeeded = true;
  } catch (err) {
    console.error('Failed to ensure baseline plans:', err);
    throw new Error('Database initialization failed.', { cause: err });
  }
}

export async function syncFirebaseUser(params: {
  uid: string;
  email: string;
  name?: string;
  picture?: string;
  provider?: string;
}) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, params.uid));
    const displayName =
      params.name?.trim() || params.email.split('@')[0] || 'کاربر VornRoom';

    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email: params.email,
          avatarUrl: params.picture ?? existing[0].avatarUrl,
        })
        .where(eq(users.uid, params.uid))
        .returning();
      return updated[0];
    }

    const allUsers = await db.select({ id: users.id }).from(users);
    const isFirst = allUsers.length === 0;

    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        displayName,
        avatarUrl: params.picture ?? null,
        isSuperAdmin: isFirst,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: params.email },
      })
      .returning();

    const user = inserted[0];
    await db
      .insert(identityProviderAccounts)
      .values({
        userId: user.id,
        provider: params.provider || 'google',
        providerSubject: params.uid,
        email: params.email,
      })
      .onConflictDoNothing();

    // Link any pending invitations matching this user's email
    await db
      .update(organizationMemberships)
      .set({ userId: user.id, status: 'active' })
      .where(
        and(
          eq(organizationMemberships.invitedEmail, params.email.toLowerCase()),
          eq(organizationMemberships.status, 'invited'),
        ),
      );

    return user;
  } catch (err) {
    console.error('User sync failed:', err);
    throw new Error('Failed to synchronize user account.', { cause: err });
  }
}

export async function createOrganizationWithDefaults(params: {
  ownerUser: { id: number; email: string; displayName: string };
  name: string;
  workspaceType: 'personal' | 'institute';
}) {
  await ensureBaselinePlans();
  const freePlanRows = await db.select().from(plans).where(eq(plans.slug, 'free'));
  const freePlan = freePlanRows[0];
  if (!freePlan) throw new Error('Default plan missing');

  const slugBase = params.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'workspace';
  const slug = `${slugBase}-${Math.random().toString(36).slice(2, 7)}`;

  const [org] = await db
    .insert(organizations)
    .values({
      name: params.name.trim(),
      slug,
      workspaceType: params.workspaceType,
      ownerUserId: params.ownerUser.id,
      currencyDisplay: 'toman',
    })
    .returning();

  const createdRoles = await db
    .insert(roles)
    .values(
      BUILTIN_ROLE_TEMPLATES.map((tpl) => ({
        organizationId: org.id,
        key: tpl.key,
        nameFa: tpl.nameFa,
        nameEn: tpl.nameEn,
        isSystem: true,
        capabilities: [...tpl.capabilities],
      })),
    )
    .returning();

  const ownerRole = createdRoles.find((r) => r.key === 'org_owner') ?? createdRoles[0];

  await db.insert(organizationMemberships).values({
    organizationId: org.id,
    userId: params.ownerUser.id,
    invitedEmail: params.ownerUser.email.toLowerCase(),
    displayName: params.ownerUser.displayName,
    roleId: ownerRole.id,
    status: 'active',
  });

  await db.insert(subscriptions).values({
    organizationId: org.id,
    planId: freePlan.id,
    billingPeriod: 'monthly',
    status: 'active',
  });

  return org;
}
