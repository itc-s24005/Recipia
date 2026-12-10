import { notFound } from "next/navigation";
import UserProfileLink from "@/components/UserProfileLink";
import { createClient } from "@/lib/supabase/server";
import FollowButton from "@/components/FollowButton";
import ReviewButton from "@/components/ReviewButton";
import RecipeActionButtons from "@/components/RecipeActionButtons";
import RelatedRecipeCard from "@/components/RelatedRecipeCard";

type RecipeRow = {
  id: number;
  user_id: string;
  title: string;
  description: string;
  image_url: string;
  cooking_time: number | null;
  servings: number | null;
  created_at: string;
};

type ProfileRow = {
  id: string;
  name: string;
  avatar_url: string | null;
};

type IngredientRow = {
  id: number;
  name: string;
  amount: string;
  sort_order: number;
};

type StepRow = {
  id: number;
  step_number: number;
  instruction: string;
  image_url: string | null;
};

type RecipeAllergenRow = {
  allergen_id: number;
};

type AllergenRow = {
  id: number;
  name: string;
};

type ReviewRow = {
  user_id: string;
  comment: string;
  image_url: string | null;
  created_at: string;
};

type ReviewProfileRow = {
  id: string;
  name: string;
  avatar_url: string | null;
};

type RelatedRecipeRow = {
  id: number;
  title: string;
  description: string;
  image_url: string;
  created_at: string;
};

type RelatedIngredientRow = {
  recipe_id: number;
  name: string;
};

type RelatedAllergenRow = {
  recipe_id: number;
  allergen_id: number;
};

export default async function RecipeDetailContent({
  id,
}: {
  id: string;
}) {
  const recipeId = Number(id);

  if (!Number.isInteger(recipeId) || recipeId <= 0) {
    notFound();
  }

  const supabase = await createClient();

  // ログインユーザーを取得
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // レシピ情報を取得
  const { data: recipeData, error: recipeError } = await supabase
    .from("recipes")
    .select(
      "id, user_id, title, description, image_url, cooking_time, servings, created_at"
    )
    .eq("id", recipeId)
    .maybeSingle();

  if (recipeError) {
    console.error(recipeError);
    throw new Error("レシピの取得に失敗しました。");
  }

  if (!recipeData) {
    notFound();
  }

  const recipe = recipeData as RecipeRow;

  // 関連情報をまとめて取得
  const [
    { data: profileData, error: profileError },
    { data: ingredientData, error: ingredientError },
    { data: stepData, error: stepError },
    { data: relationData, error: relationError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name, avatar_url")
      .eq("id", recipe.user_id)
      .maybeSingle(),

    supabase
      .from("recipe_ingredients")
      .select("id, name, amount, sort_order")
      .eq("recipe_id", recipeId)
      .order("sort_order", { ascending: true }),

    // 手順画像のURLも取得する
    supabase
      .from("recipe_steps")
      .select("id, step_number, instruction, image_url")
      .eq("recipe_id", recipeId)
      .order("step_number", { ascending: true }),

    supabase
      .from("recipe_allergens")
      .select("allergen_id")
      .eq("recipe_id", recipeId),
  ]);

  if (profileError || ingredientError || stepError || relationError) {
    console.error(profileError, ingredientError, stepError, relationError);

    throw new Error("レシピ詳細情報の取得に失敗しました。");
  }

  const profile = profileData as ProfileRow | null;
  const ingredients = (ingredientData ?? []) as IngredientRow[];
  const steps = (stepData ?? []) as StepRow[];
  const relations = (relationData ?? []) as RecipeAllergenRow[];

  // 対応アレルギー食品を取得
  const allergenIds = relations.map((item) => item.allergen_id);
  let allergens: string[] = [];

  if (allergenIds.length > 0) {
    const { data: allergenData, error: allergenError } = await supabase
      .from("allergens")
      .select("id, name")
      .in("id", allergenIds);

    if (allergenError) {
      console.error(allergenError);
      throw new Error("アレルギー食品の取得に失敗しました。");
    }

    allergens = ((allergenData ?? []) as AllergenRow[]).map(
      (item) => item.name
    );
  }

  // 関連レシピ・おすすめレシピを取得する
  // 関連レシピ：材料の一致は2点、対応アレルギー食品の一致は1点
  // 7点以上のレシピのみを対象に、上位4件まで表示する
  const { data: candidateData, error: candidateError } = await supabase
    .from("recipes")
    .select("id, title, description, image_url, created_at")
    .neq("id", recipeId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (candidateError) {
    console.error(candidateError);
    throw new Error("関連レシピの取得に失敗しました。");
  }

  const candidates = (candidateData ?? []) as RelatedRecipeRow[];
  let relatedRecipes: RelatedRecipeRow[] = [];
  let recommendedRecipes: RelatedRecipeRow[] = [];

  if (candidates.length > 0) {
    const candidateIds = candidates.map((item) => item.id);

    const [
      { data: candidateIngredientData, error: candidateIngredientError },
      { data: candidateAllergenData, error: candidateAllergenError },
    ] = await Promise.all([
      supabase
        .from("recipe_ingredients")
        .select("recipe_id, name")
        .in("recipe_id", candidateIds),
      supabase
        .from("recipe_allergens")
        .select("recipe_id, allergen_id")
        .in("recipe_id", candidateIds),
    ]);

    if (candidateIngredientError || candidateAllergenError) {
      console.error(candidateIngredientError, candidateAllergenError);
      throw new Error("関連レシピの比較情報の取得に失敗しました。");
    }

    const candidateIngredients =
      (candidateIngredientData ?? []) as RelatedIngredientRow[];
    const candidateAllergens =
      (candidateAllergenData ?? []) as RelatedAllergenRow[];

    // 空白や英字の大小文字の違いを吸収して材料名を比較する
    const normalizeIngredient = (name: string) => name.trim().toLowerCase();
    const currentIngredientNames = new Set(
      ingredients.map((item) => normalizeIngredient(item.name)).filter(Boolean)
    );
    const currentAllergenIds = new Set(allergenIds);

    const ingredientMap = new Map<number, Set<string>>();
    for (const item of candidateIngredients) {
      const name = normalizeIngredient(item.name);
      if (!name) continue;

      if (!ingredientMap.has(item.recipe_id)) {
        ingredientMap.set(item.recipe_id, new Set());
      }
      ingredientMap.get(item.recipe_id)!.add(name);
    }

    const allergenMap = new Map<number, Set<number>>();
    for (const item of candidateAllergens) {
      if (!allergenMap.has(item.recipe_id)) {
        allergenMap.set(item.recipe_id, new Set());
      }
      allergenMap.get(item.recipe_id)!.add(item.allergen_id);
    }

    const scoredCandidates = candidates.map((candidate) => {
      const candidateIngredientNames =
        ingredientMap.get(candidate.id) ?? new Set<string>();
      const candidateAllergenIds =
        allergenMap.get(candidate.id) ?? new Set<number>();

      let ingredientMatchCount = 0;
      let allergenMatchCount = 0;

      for (const name of currentIngredientNames) {
        if (candidateIngredientNames.has(name)) ingredientMatchCount += 1;
      }
      for (const allergenId of currentAllergenIds) {
        if (candidateAllergenIds.has(allergenId)) allergenMatchCount += 1;
      }

      const score = ingredientMatchCount * 2 + allergenMatchCount;

      return { recipe: candidate, score, allergenMatchCount };
    });

    // 関連レシピは7点以上に限定し、同点なら新しいレシピを優先する
    relatedRecipes = scoredCandidates
      .filter((item) => item.score >= 7)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (
          new Date(b.recipe.created_at).getTime() -
          new Date(a.recipe.created_at).getTime()
        );
      })
      .slice(0, 4)
      .map((item) => item.recipe);

    // おすすめレシピは対応アレルギー食品の共通数が多い順に表示する
    // 関連レシピと重複しないようにし、最大4件まで表示する
    const relatedRecipeIds = new Set(relatedRecipes.map((item) => item.id));
    recommendedRecipes = scoredCandidates
      .filter(
        (item) =>
          item.allergenMatchCount > 0 &&
          !relatedRecipeIds.has(item.recipe.id)
      )
      .sort((a, b) => {
        if (b.allergenMatchCount !== a.allergenMatchCount) {
          return b.allergenMatchCount - a.allergenMatchCount;
        }
        return (
          new Date(b.recipe.created_at).getTime() -
          new Date(a.recipe.created_at).getTime()
        );
      })
      .slice(0, 4)
      .map((item) => item.recipe);
  }

  // レビュー一覧を取得（新しい順）
  const { data: reviewData, error: reviewError } = await supabase
    .from("reviews")
    .select("user_id, comment, image_url, created_at")
    .eq("recipe_id", recipeId)
    .order("created_at", { ascending: false });

  if (reviewError) {
    console.error(reviewError);
    throw new Error("レビューの取得に失敗しました。");
  }

  const reviews = (reviewData ?? []) as ReviewRow[];

  // レビュー投稿者のIDを取得
  const reviewerIds = [...new Set(reviews.map((review) => review.user_id))];

  // 投稿者のプロフィールを取得
  let reviewProfiles: ReviewProfileRow[] = [];

  if (reviewerIds.length > 0) {
    const { data: reviewProfileData, error: reviewProfileError } =
      await supabase
        .from("profiles")
        .select("id, name, avatar_url")
        .in("id", reviewerIds);

    if (reviewProfileError) {
      console.error(reviewProfileError);
      throw new Error("レビュー投稿者の取得に失敗しました。");
    }

    reviewProfiles = (reviewProfileData ?? []) as ReviewProfileRow[];
  }

  // ユーザーIDからプロフィールを探せるようにする
  const reviewProfileMap = new Map(
    reviewProfiles.map((profile) => [profile.id, profile])
  );

  return (
    <main className="min-h-screen bg-[#f7f7f5] px-4 pt-24 pb-16 text-[#26364a]">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <article className="w-full overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm">
            {/* レシピ画像 */}
            <div className="relative aspect-[16/9] bg-gray-100">
              {recipe.image_url ? (
                <img
                  src={recipe.image_url}
                  alt={recipe.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-gray-400">
                  画像がありません
                </div>
              )}
            </div>

            <div className="p-6 sm:p-10">
              {/* 投稿日 */}
              <p className="text-xs text-gray-400">
                公開日：{new Date(recipe.created_at).toLocaleDateString("ja-JP")}
              </p>

              {/* タイトルといいね・お気に入り */}
              <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <h1 className="text-2xl font-bold leading-snug tracking-tight text-gray-900 sm:text-3xl">
                  {recipe.title}
                </h1>

                <div className="shrink-0">
                  <RecipeActionButtons
                    recipeId={recipe.id}
                    recipeUserId={recipe.user_id}
                  />
                </div>
              </div>

              {/* 投稿者情報 */}
              {profile && (
                <div className="mt-6 flex items-center justify-between gap-4 rounded-xl bg-gray-50/80 px-4 py-3">
                  <UserProfileLink
                    userId={profile.id}
                    isCurrentUser={user?.id === profile.id}
                    className="group flex min-w-0 items-center gap-3"
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-gray-200 bg-white">
                      {profile.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt={profile.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#669E53]/10 font-bold text-[#669E53]">
                          {profile.name.charAt(0)}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate font-semibold text-gray-800 transition-colors group-hover:text-[#669E53]">
                        {profile.name}
                      </p>
                      <p className="text-xs text-gray-400">レシピ投稿者</p>
                    </div>
                  </UserProfileLink>

                  {/* フォローボタン */}
                  <div className="shrink-0">
                    <FollowButton targetUserId={profile.id} />
                  </div>
                </div>
              )}

              {/* 説明文 */}
              <p className="mt-6 whitespace-pre-wrap break-words text-[15px] leading-7 text-gray-600">
                {recipe.description}
              </p>

              {/* 調理時間・人数 */}
              {(recipe.cooking_time !== null || recipe.servings !== null) && (
                <div className="mt-6 grid grid-cols-2 gap-3 sm:max-w-md">
                  {recipe.cooking_time !== null && (
                    <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50/70 px-4 py-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#669E53] shadow-xs">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-5 w-5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                      </span>
                      <div>
                        <p className="text-[11px] font-medium text-gray-400">
                          調理時間
                        </p>
                        <p className="text-sm font-bold text-gray-800">
                          約 {recipe.cooking_time} 分
                        </p>
                      </div>
                    </div>
                  )}

                  {recipe.servings !== null && (
                    <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50/70 px-4 py-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#669E53] shadow-xs">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-5 w-5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                        </svg>
                      </span>
                      <div>
                        <p className="text-[11px] font-medium text-gray-400">
                          分量目安
                        </p>
                        <p className="text-sm font-bold text-gray-800">
                          {recipe.servings} 人分
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 対応アレルギー食品 */}
              <section className="mt-10 rounded-xl border border-[#669E53]/25 bg-[#669E53]/[0.05] p-5">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-4 w-1 rounded-full bg-[#669E53]" />
                  <h2 className="text-base font-bold text-gray-800">
                    対応アレルギー食品（不使用）
                  </h2>
                </div>

                {allergens.length > 0 ? (
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    {allergens.map((allergen) => (
                      <span
                        key={allergen}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#669E53]/30 bg-white px-3.5 py-1.5 text-sm font-medium text-[#4d7c3e] shadow-2xs"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-3.5 w-3.5 text-[#669E53]"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2.5}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                        {allergen}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-gray-500">
                    対応アレルギー食品は登録されていません。
                  </p>
                )}
              </section>

              {/* 材料 */}
              <section className="mt-10">
                <div className="flex items-center justify-between border-b-2 border-[#669E53] pb-2.5">
                  <h2 className="text-xl font-bold text-gray-800">材料</h2>
                  {recipe.servings !== null && (
                    <span className="text-sm font-medium text-gray-500">
                      （{recipe.servings}人分）
                    </span>
                  )}
                </div>

                {ingredients.length > 0 ? (
                  <ul className="mt-2 divide-y divide-gray-100">
                    {ingredients.map((ingredient) => (
                      <li
                        key={ingredient.id}
                        className="flex items-baseline justify-between gap-4 rounded-md px-2 py-3 text-[15px] transition-colors hover:bg-gray-50/80"
                      >
                        <span className="font-medium text-gray-800">
                          {ingredient.name}
                        </span>

                        <span className="shrink-0 font-semibold text-gray-600">
                          {ingredient.amount}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-gray-400">
                    材料が登録されていません。
                  </p>
                )}
              </section>

              {/* 作り方 */}
              <section className="mt-12">
                <h2 className="border-b-2 border-[#669E53] pb-2.5 text-xl font-bold text-gray-800">
                  作り方
                </h2>

                {steps.length > 0 ? (
                  <ol className="mt-6 space-y-5">
                    {steps.map((step) => (
                      <li
                        key={step.id}
                        className="flex flex-col gap-4 rounded-xl border border-gray-100 bg-gray-50/50 p-4 sm:flex-row sm:items-start sm:p-5"
                      >
                        <div className="flex min-w-0 flex-1 gap-3.5">
                          {/* STEP番号 */}
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#669E53] text-xs font-bold text-white shadow-2xs">
                            {step.step_number}
                          </span>

                          {/* 手順の説明 */}
                          <p className="whitespace-pre-wrap break-words pt-0.5 text-[15px] leading-7 text-gray-700">
                            {step.instruction}
                          </p>
                        </div>

                        {/* 手順画像（登録されている場合のみ表示） */}
                        {step.image_url && (
                          <div className="shrink-0 sm:w-48">
                            <img
                              src={step.image_url}
                              alt={`STEP ${step.step_number} の手順画像`}
                              className="max-h-52 w-full rounded-lg border border-gray-200 bg-white object-cover sm:h-36"
                            />
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-4 text-sm text-gray-400">
                    作り方が登録されていません。
                  </p>
                )}
              </section>
            </div>
          </article>

          {/* レビューを書くボタン */}
          {user && user.id !== recipe.user_id && (
            <div className="mt-8 text-center">
              <ReviewButton
                recipeId={recipe.id}
                recipeUserId={recipe.user_id}
              />
            </div>
          )}

          {/* レビュー一覧 */}
          <section className="mt-8 rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm sm:p-10">
            <div className="flex items-center justify-between border-b-2 border-[#669E53] pb-2.5">
              <h2 className="text-xl font-bold text-gray-800">
                つくれぽ・レビュー
              </h2>
              <span className="rounded-full bg-gray-100 px-3 py-0.5 text-xs font-semibold text-gray-600">
                {reviews.length} 件
              </span>
            </div>

            {reviews.length > 0 ? (
              <div className="mt-2 divide-y divide-gray-100">
                {reviews.map((review) => {
                  const reviewer = reviewProfileMap.get(review.user_id);

                  return (
                    <div
                      key={`${review.user_id}-${review.created_at}`}
                      className="py-6 first:pt-5 last:pb-2"
                    >
                      {/* 投稿者情報 */}
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-gray-200 bg-gray-100">
                          {reviewer?.avatar_url ? (
                            <img
                              src={reviewer.avatar_url}
                              alt={reviewer.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-[#669E53]/10 font-bold text-[#669E53]">
                              {reviewer?.name?.charAt(0) ?? "?"}
                            </div>
                          )}
                        </div>

                        <div>
                          <p className="text-sm font-semibold text-gray-800">
                            {reviewer?.name ?? "ユーザー"}
                          </p>

                          <p className="text-xs text-gray-400">
                            {new Date(review.created_at).toLocaleDateString(
                              "ja-JP"
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex mt-3.5 gap-3">
                      {/* レビュー本文 */}
                      <p className="w-[calc(100%-100px)] whitespace-pre-wrap break-words text-[15px] leading-7 text-gray-700">
                        {review.comment}
                      </p>

                      {/* レビュー写真 */}
                      {review.image_url && (
                        <div className="ml-auto">
                          <img
                            src={review.image_url}
                            alt="レビュー投稿写真"
                            className="max-h-72 w-auto max-w-full rounded-xl border border-gray-200 object-contain"
                          />
                        </div>
                      )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 text-center">
                <p className="text-sm text-gray-400">
                  まだレビューはありません。最初のレビューを書いてみましょう！
                </p>
              </div>
            )}
          </section>
        </div>

        {/* 関連レシピ・おすすめレシピ */}
        <aside className="min-w-0 lg:w-80 lg:self-end lg:sticky lg:bottom-8">
          <div className="space-y-6 lg:min-h-[calc(100vh-8rem)]">
            <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
              <div className="border-b-2 border-[#669E53] pb-2.5">
                <h2 className="text-lg font-bold text-gray-800">関連レシピ</h2>
              </div>

              {relatedRecipes.length > 0 ? (
                <div className="mt-4 space-y-4">
                  {relatedRecipes.map((relatedRecipe) => (
                    <RelatedRecipeCard
                      key={relatedRecipe.id}
                      recipe={relatedRecipe}
                    />
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-gray-400">
                  関連レシピはありません。
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm">
              <div className="border-b-2 border-[#669E53] pb-2.5">
                <h2 className="text-lg font-bold text-gray-800">
                  おすすめのレシピ
                </h2>
              </div>

              {recommendedRecipes.length > 0 ? (
                <div className="mt-4 space-y-4">
                  {recommendedRecipes.map((recommendedRecipe) => (
                    <RelatedRecipeCard
                      key={recommendedRecipe.id}
                      recipe={recommendedRecipe}
                    />
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-gray-400">
                  おすすめできるレシピはありません。
                </p>
              )}
            </section>
          </div>
        </aside>
      </div>
    </main>
  );
}