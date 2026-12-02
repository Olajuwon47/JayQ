"use client";

import { useActionState } from "react";
import { Save, Send } from "lucide-react";
import { saveQuizAction, publishQuizAction } from "../actions";

const emptyQuestion = (position) => ({ position, question_type: position <= 6 ? "multiple_choice" : "true_false", prompt: "", marks: "", options: { A: "", B: "", C: "", D: "" }, answer: "" });

function normalizeQuestion(question) {
  const answerKey = question.quiz_question_answer_keys?.[0];
  return {
    position: question.position,
    question_type: question.question_type,
    prompt: question.prompt,
    marks: String(question.marks),
    options: Object.fromEntries(["A", "B", "C", "D"].map((key) => [key, question.quiz_question_options?.find((option) => option.option_key === key)?.option_text || ""])),
    answer: question.question_type === "true_false" ? (answerKey?.correct_boolean === true ? "true" : answerKey?.correct_boolean === false ? "false" : "") : answerKey?.correct_option_id || "",
  };
}

export default function QuizEditor({ quiz, questions }) {
  const [saveState, saveAction, saving] = useActionState(saveQuizAction, { error: "", success: "" });
  const [publishState, publishAction, publishing] = useActionState(publishQuizAction, { error: "", success: "" });
  const values = Array.from({ length: 10 }, (_, index) => questions[index] ? normalizeQuestion(questions[index]) : emptyQuestion(index + 1));

  return (
    <div className="quiz-editor-stack">
      <form className="student-create-section quiz-editor-form" action={saveAction}>
        <input type="hidden" name="quizId" value={quiz.id} />
        <div className="quiz-settings-grid">
          <label className="student-form-field"><span>Quiz title</span><input name="title" defaultValue={quiz.title} maxLength={200} required /></label>
          <label className="student-form-field"><span>Pass mark (%)</span><input name="passMarkPercentage" type="number" min="0" max="100" step="0.01" defaultValue={quiz.pass_mark_percentage ?? ""} required /></label>
          <label className="student-form-field"><span>Opening date and time</span><input name="opensAt" type="datetime-local" defaultValue={quiz.opens_at ? new Date(quiz.opens_at).toISOString().slice(0, 16) : ""} required /></label>
        </div>
        <div className="quiz-question-list">
          {values.map((question) => <QuestionFields key={question.position} question={question} />)}
        </div>
        {saveState.error ? <p className="student-form-message is-error" role="alert">{saveState.error}</p> : null}
        {saveState.success ? <p className="student-form-message is-success" role="status">{saveState.success}</p> : null}
        <button className="button button-dark student-form-submit" type="submit" disabled={saving}><Save size={15} />{saving ? "Saving quiz..." : "Save quiz"}</button>
      </form>
      <form className="publish-panel" action={publishAction}>
        <input type="hidden" name="quizId" value={quiz.id} />
        <div><strong>{quiz.status === "published" ? "Quiz published" : "Ready to publish?"}</strong><p>A quiz must contain 6 multiple-choice and 4 true-or-false questions before it can be published.</p></div>
        {publishState.error ? <p className="student-form-message is-error" role="alert">{publishState.error}</p> : null}
        {publishState.success ? <p className="student-form-message is-success" role="status">{publishState.success}</p> : null}
        <button className="button button-lime" type="submit" disabled={publishing || quiz.status === "published"}><Send size={15} />{publishing ? "Publishing..." : quiz.status === "published" ? "Published" : "Publish quiz"}</button>
      </form>
    </div>
  );
}

function QuestionFields({ question }) {
  return <fieldset className="quiz-question-card">
    <legend>Question {String(question.position).padStart(2, "0")}</legend>
    <div className="quiz-question-header"><label className="student-form-field"><span>Question type</span><select name={`question_${question.position}_type`} defaultValue={question.question_type}><option value="multiple_choice">Multiple choice</option><option value="true_false">True or false</option></select></label><label className="student-form-field"><span>Marks</span><input name={`question_${question.position}_marks`} type="number" min="0.01" step="0.01" defaultValue={question.marks} required /></label></div>
    <label className="student-form-field"><span>Question prompt</span><textarea name={`question_${question.position}_prompt`} defaultValue={question.prompt} rows="2" required placeholder="Write the question students will answer" /></label>
    <div className="quiz-options-grid">{["A", "B", "C", "D"].map((key) => <label className="student-form-field" key={key}><span>Option {key}</span><input name={`question_${question.position}_option_${key}`} defaultValue={question.options[key]} placeholder={`Option ${key}`} /></label>)}</div>
    <label className="student-form-field"><span>Correct answer</span><input name={`question_${question.position}_answer`} defaultValue={question.answer} required placeholder="For MCQ use option ID after saving; true/false use true or false" /></label>
  </fieldset>;
}
