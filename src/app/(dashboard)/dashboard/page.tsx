import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/expenses/status-badge";
import { PlusCircle, Receipt, Clock, CheckCircle, XCircle, ArrowRight } from "lucide-react";
import { ExpenseStatus } from "@prisma/client";

async function getDashboardData(clerkUserId: string) {
  const user = await prisma.user.findUnique({
    where: { clerkUserId },
    include: { org: true },
  });
  if (!user) return null;

  const [expenses, pendingCount, approvedCount, rejectedCount] = await Promise.all([
    prisma.expense.findMany({
      where: user.role === "EMPLOYEE" ? { submittedById: user.id } : { orgId: user.orgId },
      include: {
        submittedBy: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.expense.count({
      where: {
        orgId: user.orgId,
        status: ExpenseStatus.PENDING,
        ...(user.role === "EMPLOYEE" ? { submittedById: user.id } : {}),
      },
    }),
    prisma.expense.count({
      where: {
        orgId: user.orgId,
        status: ExpenseStatus.APPROVED,
        ...(user.role === "EMPLOYEE" ? { submittedById: user.id } : {}),
      },
    }),
    prisma.expense.count({
      where: {
        orgId: user.orgId,
        status: ExpenseStatus.REJECTED,
        ...(user.role === "EMPLOYEE" ? { submittedById: user.id } : {}),
      },
    }),
  ]);

  const totalAmount = expenses
    .filter((e) => e.status === ExpenseStatus.APPROVED)
    .reduce((sum, e) => sum + Number(e.totalAmount), 0);

  return { user, expenses, pendingCount, approvedCount, rejectedCount, totalAmount };
}

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const data = await getDashboardData(userId);
  if (!data) redirect("/sign-in");

  const { user, expenses, pendingCount, approvedCount, rejectedCount, totalAmount } = data;

  const stats = [
    { label: "Pending Review", value: pendingCount, icon: Clock, color: "text-blue-400", bg: "bg-blue-500/10" },
    { label: "Approved", value: approvedCount, icon: CheckCircle, color: "text-emerald-400", bg: "bg-emerald-500/10" },
    { label: "Rejected", value: rejectedCount, icon: XCircle, color: "text-red-400", bg: "bg-red-500/10" },
    { label: "Total Approved ($)", value: `$${totalAmount.toLocaleString()}`, icon: Receipt, color: "text-primary", bg: "bg-primary/10" },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Welcome back, {user.firstName} 👋
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {user.org.name} · <Badge variant="secondary" className="text-xs">{user.role}</Badge>
          </p>
        </div>
        <Button asChild>
          <Link href="/expenses/new">
            <PlusCircle className="h-4 w-4" />
            New Expense
          </Link>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, color, bg }) => (
          <Card key={label}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
                  <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
                </div>
                <div className={`p-2 rounded-lg ${bg}`}>
                  <Icon className={`h-5 w-5 ${color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent expenses */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <CardTitle className="text-base">Recent Expenses</CardTitle>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/approvals" className="text-xs text-muted-foreground gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {expenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Receipt className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">No expenses yet</p>
              <Button asChild size="sm" className="mt-4">
                <Link href="/expenses/new">Submit your first expense</Link>
              </Button>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left text-xs font-medium text-muted-foreground px-6 py-3">MERCHANT</th>
                  <th className="text-left text-xs font-medium text-muted-foreground px-6 py-3">CATEGORY</th>
                  <th className="text-left text-xs font-medium text-muted-foreground px-6 py-3">AMOUNT</th>
                  <th className="text-left text-xs font-medium text-muted-foreground px-6 py-3">DATE</th>
                  <th className="text-left text-xs font-medium text-muted-foreground px-6 py-3">STATUS</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id} className="border-b border-border/50 hover:bg-accent/30 transition-colors">
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-foreground">{expense.merchant}</p>
                      {user.role !== "EMPLOYEE" && (
                        <p className="text-xs text-muted-foreground">
                          {expense.submittedBy.firstName} {expense.submittedBy.lastName}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-muted-foreground">{expense.category}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-medium text-foreground">
                        {expense.currency} {Number(expense.totalAmount).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-muted-foreground">
                        {new Date(expense.date).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={expense.status} />
                    </td>
                    <td className="px-6 py-4">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/expenses/${expense.id}`}>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
