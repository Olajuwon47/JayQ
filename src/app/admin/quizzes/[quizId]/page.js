import Link from "next/link";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import QuizEditor from "./quiz-editor";

export const metadata = { title: "Edit quiz" };

export default async function QuizEditorPage({ params }) {
  const { quizId } = await params;
  const supabase = await createClient();
  const { data: quiz, error } = await supabase.from("quizzes").select("id, title, status, pass_mark_percentage, opens_at").eq("id", quizId).maybeSingle();
  if (error || !quiz) notFound();

  const { data: questions } = await supabase
    .from("quiz_questions")
    .select("id, position, question_type, prompt, marks, quiz_question_options(id, option_key, option_text), quiz_question_answer_keys(correct_option_id, correct_boolean)")
    .eq("quiz_id", quizId)
    .order("position");

  return (
    <main className="login-page">
      <div className="login-topbar">
        <Link className="brand" href="/" aria-label="JayQ home"><span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span><span>jayq</span></Link>
        <Link className="login-back" href="/admin/quizzes"><ArrowLeft size={15} /> Quiz management</Link>
      </div>
      <section className="students-shell quiz-shell">
        <p className="section-kicker"><ClipboardList size={13} /> QUIZ BUILDER</p>
        <h1>{quiz.title}</h1>
        <p className="students-description">Build all 10 questions, set the answer keys and publish when the assessment is ready.</p>
        <QuizEditor quiz={quiz} questions={questions || []} />
      </section>
      <footer className="login-footer">JayQ - Clear assessments. Confident progress.</footer>
    </main>
  );
}
