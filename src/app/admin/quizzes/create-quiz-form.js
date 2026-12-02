"use client";

import { useActionState } from "react";
import { createQuizAction } from "./actions";

const initialState = { error: "", success: "" };

export default function CreateQuizForm() {
  const [state, formAction, pending] = useActionState(createQuizAction, initialState);

  return (
    <form className="quiz-create-form" action={formAction}>
      <div className="student-form-grid">
        <label className="student-form-field quiz-title-field">
          <span>Quiz title</span>
          <input name="title" required maxLength={200} placeholder="e.g. Biology - Term 1" />
        </label>
        <label className="student-form-field">
          <span>Pass mark (%)</span>
          <input name="passMarkPercentage" type="number" min="0" max="100" step="0.01" placeholder="Set later" />
        </label>
        <label className="student-form-field">
          <span>Opening date and time</span>
          <input name="opensAt" type="datetime-local" />
        </label>
      </div>
      <p className="student-form-help">New quizzes are saved as drafts. Add all 10 questions before publishing.</p>
      {state.error ? <p className="student-form-message is-error" role="alert">{state.error}</p> : null}
      {state.success ? <p className="student-form-message is-success" role="status">{state.success}</p> : null}
      <button className="button button-dark student-form-submit" type="submit" disabled={pending}>
        {pending ? "Saving draft..." : "Create draft quiz"}
      </button>
    </form>
  );
}
