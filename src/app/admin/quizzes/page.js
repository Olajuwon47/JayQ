import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, FilePenLine, Plus } from "lucide-react";
import AuthLoading from "@/components/auth-loading";
import { createClient } from "@/lib/supabase/server";
import CreateQuizForm from "./create-quiz-form";
import { Suspense } from "react";

function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>;
}

export const metadata = { title: "Quiz management" };

export default function AdminQuizzesPage() {
  return (
    <main className="login-page">
      <div className="login-topbar">
        <Link className="brand" href="/" aria-label="JayQ home"><BrandMark /><span>jayq</span></Link>
        <Link className="login-back" href="/admin/dashboard"><ArrowLeft size={15} /> Administrator dashboard</Link>
      </div>
      <section className="students-shell quiz-shell">
        <p className="section-kicker">ADMINISTRATOR WORKSPACE</p>
        <h1>Quiz management</h1>
        <p className="students-description">Create draft assessments, then add questions and publish them when they are ready.</p>
        <section className="student-create-section" aria-labelledby="create-quiz-heading">
          <h2 id="create-quiz-heading"><Plus size={17} /> Create a quiz draft</h2>
          <CreateQuizForm />
        </section>
        <Suspense fallback={<AuthLoading message="Loading quizzes..." />}>
          <QuizTable />
        </Suspense>
      </section>
      <footer className="login-footer">JayQ - Clear assessments. Confident progress.</footer>
    </main>
  );
}

async function QuizTable() {
  await connection();
  const supabase = await createClient();
  const { data: quizzes, error } = await supabase
    .from("quizzes")
    .select("id, title, status, pass_mark_percentage, opens_at, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return <div className="login-notice student-storage-notice">Quiz storage is not ready. Apply the Phase 3 quiz migration, then reload this page.</div>;
  }

  if (!quizzes?.length) {
    return <div className="students-empty">No quizzes yet. Create the first draft above.</div>;
  }

  return (
    <div className="students-table-wrap">
      <table className="students-table quizzes-table">
        <thead><tr><th>Quiz</th><th>Status</th><th>Pass mark</th><th>Opens</th><th>Questions</th></tr></thead>
        <tbody>{quizzes.map((quiz) => (
          <tr key={quiz.id}>
            <td><strong>{quiz.title}</strong></td>
            <td><span className={quiz.status === "published" ? "student-status is-active" : "student-status"}>{quiz.status === "published" ? "Published" : "Draft"}</span></td>
            <td>{quiz.pass_mark_percentage === null ? "Not set" : `${quiz.pass_mark_percentage}%`}</td>
            <td>{quiz.opens_at ? new Date(quiz.opens_at).toLocaleString() : "Not scheduled"}</td>
            <td><Link className="table-action" href={`/admin/quizzes/${quiz.id}`}><FilePenLine size={14} /> Edit quiz</Link></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
