
import Link from "next/link";

export type RecipeCardData = {
  id: number;
  title: string;
  image_url: string;
  allergens: string[];
};

type RecipeCardProps = {
  recipe: RecipeCardData;
};

export default function RecipeCard({ recipe }: RecipeCardProps) {
  return (
    <Link
      href={`/recipe/${recipe.id}`}
      className="h-[460px] group block overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:bg-gray-100"
    >
      <div className="h-[220px] overflow-hidden bg-gray-100">
        {recipe.image_url ? (
          <img
            src={recipe.image_url}
            alt={recipe.title}
            className="h-full w-full object-cover transition duration-300 hover:brightness-90"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-gray-400">
            画像がありません
          </div>
        )}
      </div>

      <div className="p-3">
        <h3
          className="truncate text-[20px] font-bold text-gray-800"
          title={recipe.title}
        >
          {recipe.title}
        </h3>

        <div className="mt-3">

          {recipe.allergens.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {recipe.allergens.map((allergen) => (
                <span
                  key={allergen}
                  className="rounded-full bg-green-50 px-1.5 py-1 text-xs text-green-700"
                >
                  {allergen}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-400">
              登録されていません
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
