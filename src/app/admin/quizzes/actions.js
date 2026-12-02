"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function getAdminClient() {
  const supabase = await createClient();
  const { data: claimsResult, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsResult?.claims;
  if (claimsError || claims?.app_metadata?.role !== "admin") return { error: "You are not authorized to manage quizzes." };
  return { supabase, claims };
}

export async function createQuizAction(_previousState, formData) {
  const access = await getAdminClient();
  if (access.error) return { error: access.error, success: "" };
  const { supabase, claims } = access;

  const title = String(formData.get("title") || "").trim();
  const passMarkValue = String(formData.get("passMarkPercentage") || "").trim();
  const opensAtValue = String(formData.get("opensAt") || "").trim();

  if (!title) {
    return { error: "Enter a quiz title.", success: "" };
  }

  if (title.length > 200) {
    return { error: "The quiz title cannot exceed 200 characters.", success: "" };
  }

  const passMark = passMarkValue === "" ? null : Number(passMarkValue);
  if (passMark !== null && (!Number.isFinite(passMark) || passMark < 0 || passMark > 100)) {
    return { error: "The pass mark must be between 0 and 100 percent.", success: "" };
  }

  const opensAt = opensAtValue ? new Date(opensAtValue) : null;
  if (opensAtValue && Number.isNaN(opensAt.getTime())) {
    return { error: "Enter a valid opening date and time.", success: "" };
  }

  const { error } = await supabase.from("quizzes").insert({
    title,
    status: "draft",
    pass_mark_percentage: passMark,
    opens_at: opensAt?.toISOString() || null,
    created_by: claims.sub,
  });

  if (error) {
    return { error: "The draft quiz could not be saved. Check the quiz database setup and try again.", success: "" };
  }

  revalidatePath("/admin/quizzes");
  revalidatePath("/admin/dashboard");
  return { error: "", success: "Draft quiz created." };
}

export async function saveQuizAction(_previousState, formData) {
  const access = await getAdminClient();
  if (access.error) return { error: access.error, success: "" };
  const { supabase, claims } = access;
  const quizId = String(formData.get("quizId") || "");
  const title = String(formData.get("title") || "").trim();
  const passMark = Number(formData.get("passMarkPercentage"));
  const opensAtValue = String(formData.get("opensAt") || "");
  const opensAt = new Date(opensAtValue);
  if (!quizId || !title || !Number.isFinite(passMark) || passMark < 0 || passMark > 100 || Number.isNaN(opensAt.getTime())) return { error: "Complete the quiz settings with a valid title, pass mark and opening time.", success: "" };

  const questions = Array.from({ length: 10 }, (_, index) => {
    const position = index + 1;
    const type = String(formData.get(`question_${position}_type`) || "");
    return { position, type, prompt: String(formData.get(`question_${position}_prompt`) || "").trim(), marks: Number(formData.get(`question_${position}_marks`)), answer: String(formData.get(`question_${position}_answer`) || "").trim(), options: ["A", "B", "C", "D"].map((key) => ({ key, text: String(formData.get(`question_${position}_option_${key}`) || "").trim() })) };
  });
  if (questions.some((q) => !["multiple_choice", "true_false"].includes(q.type) || !q.prompt || !Number.isFinite(q.marks) || q.marks <= 0 || !q.answer)) return { error: "Complete every question, mark and correct answer before saving.", success: "" };
  if (questions.filter((q) => q.type === "multiple_choice").length !== 6 || questions.filter((q) => q.type === "true_false").length !== 4) return { error: "Use exactly 6 multiple-choice and 4 true-or-false questions.", success: "" };
  if (questions.some((q) => q.type === "multiple_choice" && q.options.some((option) => !option.text))) return { error: "Each multiple-choice question needs four options.", success: "" };
  if (questions.some((q) => q.type === "true_false" && !["true", "false"].includes(q.answer.toLowerCase()))) return { error: "True-or-false answers must be true or false.", success: "" };

  const { error: quizError } = await supabase.from("quizzes").update({ title, pass_mark_percentage: passMark, opens_at: opensAt.toISOString(), updated_at: new Date().toISOString() }).eq("id", quizId);
  if (quizError) return { error: "The quiz settings could not be saved.", success: "" };
  await supabase.from("quiz_questions").delete().eq("quiz_id", quizId);
  for (const question of questions) {
    const { data: saved, error } = await supabase.from("quiz_questions").insert({ quiz_id: quizId, position: question.position, question_type: question.type, prompt: question.prompt, marks: question.marks }).select("id").single();
    if (error) return { error: "A question could not be saved. Please try again.", success: "" };
    if (question.type === "multiple_choice") {
      const { data: options, error: optionError } = await supabase.from("quiz_question_options").insert(question.options.map((option) => ({ question_id: saved.id, option_key: option.key, option_text: option.text }))).select("id, option_key");
      if (optionError) return { error: "Question options could not be saved.", success: "" };
      const correct = options.find((option) => option.option_key === question.answer.toUpperCase()) || options.find((option) => option.id === question.answer);
      if (!correct) return { error: `Question ${question.position} needs a valid option key: A, B, C or D.`, success: "" };
      await supabase.from("quiz_question_answer_keys").insert({ question_id: saved.id, correct_option_id: correct.id });
    } else await supabase.from("quiz_question_answer_keys").insert({ question_id: saved.id, correct_boolean: question.answer.toLowerCase() === "true" });
  }
  revalidatePath(`/admin/quizzes/${quizId}`);
  revalidatePath("/admin/quizzes");
  return { error: "", success: "Quiz saved." };
}

export async function publishQuizAction(_previousState, formData) {
  const access = await getAdminClient();
  if (access.error) return { error: access.error, success: "" };
  const { supabase } = access;
  const quizId = String(formData.get("quizId") || "");
  const { data: quiz } = await supabase.from("quizzes").select("pass_mark_percentage, opens_at").eq("id", quizId).maybeSingle();
  const { data: questions } = await supabase.from("quiz_questions").select("question_type").eq("quiz_id", quizId);
  if (!quiz?.pass_mark_percentage || !quiz?.opens_at || questions?.length !== 10 || questions.filter((q) => q.question_type === "multiple_choice").length !== 6 || questions.filter((q) => q.question_type === "true_false").length !== 4) return { error: "Save a complete quiz with a pass mark and opening time before publishing.", success: "" };
  const { error } = await supabase.from("quizzes").update({ status: "published", updated_at: new Date().toISOString() }).eq("id", quizId);
  if (error) return { error: "The quiz could not be published. Check every question and answer key.", success: "" };
  revalidatePath(`/admin/quizzes/${quizId}`);
  revalidatePath("/admin/quizzes");
  return { error: "", success: "Quiz published." };
}
