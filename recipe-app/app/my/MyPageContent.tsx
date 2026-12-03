
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import MyRecipeTabs, {
  type FavoriteRecipe,
} from "./components/MyRecipeTabs";
import type { RecipeCardData } from "@/components/RecipeCard";
import MyPageActions from "./components/MyPageActions";
import FollowingListModal from "./components/FollowingListModal";
import LogoutButton from "@/components/logout-button";

const PAGE_SIZE = 6;

type RecipeRow = {
  id: number;
  title: string;
  created_at: string;
  image_url: string;
};

type RecipeAllergenRow = {
  recipe_id: number;
  allergen_id: number;
};

type AllergenRow = {
  id: number;
  name: string;
};

export default async function MyPageContent() {
  const supabase = await createClient();

  // ログインユーザーを取得
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const userId = user.id;

  // お気に入り登録したレシピIDを取得
const { data: favoriteData, error: favoriteError } = await supabase
  .from("favorites")
  .select("recipe_id")
  .eq("user_id", userId);

if (favoriteError) {
  console.error(favoriteError);
  throw new Error("お気に入り情報の取得に失敗しました。");
}

// お気に入りレシピID一覧
const favoriteRecipeIds = (favoriteData ?? []).map(
  (item) => item.recipe_id
);


// お気に入りレシピを取得
let favoriteRecipes: FavoriteRecipe[] = [];

if (favoriteRecipeIds.length > 0) {
  const { data: favoriteRecipeData, error: favoriteRecipeError } =
    await supabase
      .from("recipes")
      .select("id, title, image_url, created_at")
      .in("id", favoriteRecipeIds)
      .order("created_at", { ascending: false });

  if (favoriteRecipeError) {
    console.error(favoriteRecipeError);
    throw new Error("お気に入りレシピの取得に失敗しました。");
  }

  // お気に入りレシピのアレルギー情報を取得
  const { data: favoriteRelationData, error: favoriteRelationError } =
    await supabase
      .from("recipe_allergens")
      .select("recipe_id, allergen_id")
      .in("recipe_id", favoriteRecipeIds);

  if (favoriteRelationError) {
    console.error(favoriteRelationError);
    throw new Error("お気に入りレシピのアレルギー情報の取得に失敗しました。");
  }

  const favoriteRelations =
    (favoriteRelationData ?? []) as RecipeAllergenRow[];

  // アレルギーIDを取得
  const favoriteAllergenIds = [
    ...new Set(
      favoriteRelations.map((item) => item.allergen_id)
    ),
  ];

  // アレルギー名を取得
  let favoriteAllergenNames = new Map<number, string>();

  if (favoriteAllergenIds.length > 0) {
    const { data: favoriteAllergenData, error: favoriteAllergenError } =
      await supabase
        .from("allergens")
        .select("id, name")
        .in("id", favoriteAllergenIds);

    if (favoriteAllergenError) {
      console.error(favoriteAllergenError);
      throw new Error("アレルギー食品の取得に失敗しました。");
    }

    const favoriteAllergenRows =
      (favoriteAllergenData ?? []) as AllergenRow[];

    favoriteAllergenNames = new Map(
      favoriteAllergenRows.map((item) => [item.id, item.name])
    );
  }

  // レシピごとにアレルギー名を設定
  favoriteRecipes = (favoriteRecipeData ?? []).map((recipe) => ({
    ...recipe,
    allergens: favoriteRelations
      .filter((relation) => relation.recipe_id === recipe.id)
      .map((relation) =>
        favoriteAllergenNames.get(relation.allergen_id)
      )
      .filter((name): name is string => Boolean(name)),
  })) as FavoriteRecipe[];
}


  // プロフィールを取得
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, name, avatar_url, bio, created_at")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    console.error(profileError);
    throw new Error("プロフィールの取得に失敗しました。");
  }

  if (!profile) {
    throw new Error("プロフィールが見つかりませんでした。");
  }

  // フォロワー数・フォロー中の人数・投稿レシピ数・レシピ一覧
  const [
    { count: followerCount, error: followerError },
    { count: followingCount, error: followingError },
    { count: recipeCount, error: recipeCountError },
    { data: recipeData, error: recipeError },
  ] = await Promise.all([
    supabase
      .from("follows")
      .select("*", { count: "exact", head: true })
      .eq("following_id", userId),

    supabase
      .from("follows")
      .select("*", { count: "exact", head: true })
      .eq("follower_id", userId),

    supabase
      .from("recipes")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId),

    supabase
      .from("recipes")
      .select("id, title, image_url, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(0, PAGE_SIZE),
  ]);

  if (
    followerError ||
    followingError ||
    recipeCountError ||
    recipeError
  ) {
    console.error(
      followerError,
      followingError,
      recipeCountError,
      recipeError
    );
    throw new Error("マイページ情報の取得に失敗しました。");
  }

  const rows = (recipeData ?? []) as RecipeRow[];
  const hasMore = rows.length > PAGE_SIZE;
  const firstRecipes = rows.slice(0, PAGE_SIZE);

  let initialRecipes: RecipeCardData[] = [];

  // 最初の6件のレシピに対応するアレルギー情報を取得
  if (firstRecipes.length > 0) {
    const recipeIds = firstRecipes.map((recipe) => recipe.id);

    const { data: relationData, error: relationError } =
      await supabase
        .from("recipe_allergens")
        .select("recipe_id, allergen_id")
        .in("recipe_id", recipeIds);

    if (relationError) {
      console.error(relationError);
      throw new Error("アレルギー情報の取得に失敗しました。");
    }

    const relations = (relationData ?? []) as RecipeAllergenRow[];

    const allergenIds = [
      ...new Set(relations.map((item) => item.allergen_id)),
    ];

    let allergenNames = new Map<number, string>();

    if (allergenIds.length > 0) {
      const { data: allergenData, error: allergenError } =
        await supabase
          .from("allergens")
          .select("id, name")
          .in("id", allergenIds);

      if (allergenError) {
        console.error(allergenError);
        throw new Error("アレルギー食品の取得に失敗しました。");
      }

      const allergenRows = (allergenData ?? []) as AllergenRow[];

      allergenNames = new Map(
        allergenRows.map((item) => [item.id, item.name])
      );
    }

    initialRecipes = firstRecipes.map((recipe) => ({
      ...recipe,
      allergens: relations
        .filter((relation) => relation.recipe_id === recipe.id)
        .map((relation) => allergenNames.get(relation.allergen_id))
        .filter((name): name is string => Boolean(name)),
    }));
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 pt-26 pb-10">
      <div className="mx-auto max-w-5xl">
        {/* プロフィール */}
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full bg-gray-100">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={`${profile.name}のプロフィール画像`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-3xl font-bold text-gray-400">
                  {profile.name.charAt(0)}
                </div>
              )}
            </div>

            <div className="w-full text-center sm:text-left">
              <div className="flex gap-150">
                <h1 className="text-2xl font-bold text-gray-800">
                  {profile.name}
                </h1>
                <div className="[&>button]:rounded-full [&>button]:border [&>button]:border-gray-300 [&>button]:px-4 [&>button]:py-1.5 [&>button]:text-sm [&>button]:font-semibold [&>button]:text-gray-700 [&>button]:transition [&>button]:hover:bg-gray-100">
                  <LogoutButton />
                </div>
              </div>

              <p className="mt-2 text-sm text-gray-500">{profile.created_at && new Date(profile.created_at).toLocaleDateString()}から利用</p>

              {/* 人数表示 */}
              <div className="mt-5 flex justify-center gap-8 sm:justify-start">

                <div className="text-center">
                  <p className="text-xl font-bold text-gray-800">
                    {recipeCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    投稿レシピ
                  </p>
                </div>
                
                <div className="text-center">
                  <p className="text-xl font-bold text-gray-800">
                    {followerCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    フォロワー
                  </p>
                </div>

                {/* フォロー中の人数をクリックすると一覧を表示 */}
                <FollowingListModal
                  followingCount={followingCount ?? 0}
                />
              </div>
            </div>
          </div>
          {/* プロフィール編集 */}
          <MyPageActions initialBio={profile.bio ?? ""} />
          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-7 text-gray-600">
            {profile.bio || "プロフィールはまだ登録されていません。"}
          </p>
        </section>

        {/* 投稿レシピ */}
        <MyRecipeTabs
        userId={userId}
        initialRecipes={initialRecipes}
        initialHasMore={hasMore}
        favoriteRecipes={favoriteRecipes}
        />
      </div>
    </main>
  );
}
