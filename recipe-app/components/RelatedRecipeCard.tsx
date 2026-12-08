import Link from "next/link";

type RelatedRecipe = {
  id: number;
  title: string;
  description: string;
  image_url: string;
  created_at: string;
};

type RelatedRecipeCardProps = {
  recipe: RelatedRecipe;
};

export default function RelatedRecipeCard({
  recipe,
}: RelatedRecipeCardProps) {
  return (
    <Link
      href={`/recipe/${recipe.id}`}
      className="group flex gap-3 rounded-xl border border-gray-100 p-2.5 transition hover:border-[#669E53]/40 hover:bg-[#669E53]/[0.04]"
    >
      <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-gray-100">
        {recipe.image_url ? (
          <img
            src={recipe.image_url}
            alt={recipe.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-gray-400">
            画像なし
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 py-0.5">
        <h3
          className="line-clamp-2 text-sm font-bold leading-5 text-gray-800 transition-colors group-hover:text-[#669E53]"
          title={recipe.title}
        >
          {recipe.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-gray-500">
          {recipe.description || "説明文はありません。"}
        </p>
      </div>
    </Link>
  );
}
