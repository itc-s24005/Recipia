"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Image from "next/image";

type Ingredient = {
  name: string;
  amount: string;
};

type Step = {
  instruction: string;
  image: File | null;
  previewUrl: string;
};

type Allergen = {
  id: number;
  name: string;
};

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export default function RecipePostPage() {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cookingTime, setCookingTime] = useState("");
  const [servings, setServings] = useState("");

  const [ingredients, setIngredients] = useState<Ingredient[]>([
    { name: "", amount: "" },
  ]);

  const [steps, setSteps] = useState<Step[]>([
    { instruction: "", image: null, previewUrl: "" },
  ]);

  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [selectedAllergenIds, setSelectedAllergenIds] = useState<number[]>([]);

  const [loading, setLoading] = useState(false);
  const [allergenLoading, setAllergenLoading] = useState(true);
  const [error, setError] = useState("");

  // アレルゲン一覧を取得
  useEffect(() => {
    const fetchAllergens = async () => {
      const { data, error } = await supabase
        .from("allergens")
        .select("id, name")
        .order("id", { ascending: true });

      if (error) {
        console.error("アレルゲン取得エラー:", error);
        setError("アレルゲン情報を取得できませんでした。");
      } else {
        setAllergens(data ?? []);
      }

      setAllergenLoading(false);
    };

    fetchAllergens();
  }, []);

  // レシピ画像選択
  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (
      !["image/jpeg", "image/png"].includes(file.type) ||
      file.size > MAX_IMAGE_SIZE
    ) {
      setError("5MB以下のJPEGまたはPNG画像を選んでください");
      event.target.value = "";
      return;
    }

    setError("");
    setImage(file);

    setPreviewUrl((current) => {
      if (current) {
        URL.revokeObjectURL(current);
      }

      return URL.createObjectURL(file);
    });
  };

  // 材料の更新
  const updateIngredient = (
    index: number,
    field: keyof Ingredient,
    value: string
  ) => {
    setIngredients((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  };

  // 材料を追加
  const addIngredient = () => {
    if (ingredients.length >= 30) return;

    setIngredients((current) => [...current, { name: "", amount: "" }]);
  };

  // 材料を削除
  const removeIngredient = (index: number) => {
    setIngredients((current) => current.filter((_, i) => i !== index));
  };

  // 手順の文章を更新
  const updateStep = (index: number, value: string) => {
    setSteps((current) =>
      current.map((item, i) =>
        i === index ? { ...item, instruction: value } : item
      )
    );
  };

  // 手順画像を選択
  const handleStepImageChange = (
    index: number,
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (
      !["image/jpeg", "image/png"].includes(file.type) ||
      file.size > MAX_IMAGE_SIZE
    ) {
      setError("手順画像は5MB以下のJPEGまたはPNG画像を選んでください。");
      event.target.value = "";
      return;
    }

    setError("");

    const newPreviewUrl = URL.createObjectURL(file);

    setSteps((current) =>
      current.map((item, i) => {
        if (i !== index) return item;

        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }

        return {
          ...item,
          image: file,
          previewUrl: newPreviewUrl,
        };
      })
    );

    // 同じファイルを再選択できるようにする
    event.target.value = "";
  };

  // 手順画像を削除
  const removeStepImage = (index: number) => {
    setSteps((current) =>
      current.map((item, i) => {
        if (i !== index) return item;

        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }

        return {
          ...item,
          image: null,
          previewUrl: "",
        };
      })
    );
  };

  // 手順を追加
  const addStep = () => {
    if (steps.length >= 20) return;

    setSteps((current) => [
      ...current,
      { instruction: "", image: null, previewUrl: "" },
    ]);
  };

  // 手順を削除
  const removeStep = (index: number) => {
    setSteps((current) => {
      const target = current[index];

      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }

      return current.filter((_, i) => i !== index);
    });
  };

  // アレルゲン選択
  const toggleAllergen = (id: number) => {
    setSelectedAllergenIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  };

  // 入力チェック
  const validate = () => {
    if (!image) {
      return "レシピ画像を選択してください。";
    }

    if (title.trim().length < 1 || title.trim().length > 40) {
      return "タイトルは1〜40文字で入力してください。";
    }

    if (description.trim().length < 1 || description.trim().length > 150) {
      return "説明文は1〜150文字で入力してください。";
    }

    const validIngredients = ingredients.filter(
      (item) => item.name.trim() !== "" || item.amount.trim() !== ""
    );

    if (validIngredients.length < 1 || validIngredients.length > 30) {
      return "材料は1〜30行で入力してください。";
    }

    for (const item of validIngredients) {
      if (item.name.trim().length < 1 || item.name.trim().length > 25) {
        return "材料名は1〜25文字で入力してください。";
      }

      if (item.amount.trim().length < 1 || item.amount.trim().length > 20) {
        return "分量は1〜20文字で入力してください。";
      }
    }

    const validSteps = steps.filter((item) => item.instruction.trim() !== "");

    if (validSteps.length < 1 || validSteps.length > 20) {
      return "作り方は1〜20行で入力してください。";
    }

    for (const step of validSteps) {
      if (
        step.instruction.trim().length < 1 ||
        step.instruction.trim().length > 150
      ) {
        return "作り方は1〜150文字で入力してください。";
      }
    }

    if (
      cookingTime.trim() !== "" &&
      (!Number.isInteger(Number(cookingTime)) || Number(cookingTime) < 1)
    ) {
      return "調理時間は1以上の整数で入力してください。";
    }

    if (
      servings.trim() !== "" &&
      (!Number.isInteger(Number(servings)) || Number(servings) < 1)
    ) {
      return "人数は1以上の整数で入力してください。";
    }

    return "";
  };

  // 投稿処理
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading) return;

    const validationError = validate();

    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setLoading(true);

    // アップロードした画像のStorageパスを管理
    const uploadedPaths: string[] = [];

    try {
      // ログインユーザーを取得
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("ログイン情報を取得できませんでした。");
      }

      if (!image) {
        throw new Error("画像が選択されていません。");
      }

      // レシピ画像をStorageにアップロード
      const extension = image.type === "image/png" ? "png" : "jpg";
      const fileName = `${crypto.randomUUID()}.${extension}`;
      const recipeImagePath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("recipe-images")
        .upload(recipeImagePath, image, {
          contentType: image.type,
          upsert: false,
        });

      if (uploadError) {
        throw uploadError;
      }

      uploadedPaths.push(recipeImagePath);

      // レシピ画像URLを取得
      const {
        data: { publicUrl },
      } = supabase.storage
        .from("recipe-images")
        .getPublicUrl(recipeImagePath);

      // 材料データを作成
      const validIngredients = ingredients
        .filter((item) => item.name.trim() !== "" || item.amount.trim() !== "")
        .map((item) => ({
          name: item.name.trim(),
          amount: item.amount.trim(),
        }));

      // 手順と手順画像を作成
      const validSteps = [];

      for (const step of steps) {
        // 文章が空の手順は除外
        if (step.instruction.trim() === "") continue;

        let stepImageUrl: string | null = null;

        // 手順画像が選択されている場合だけアップロード
        if (step.image) {
          const stepExtension = step.image.type === "image/png" ? "png" : "jpg";

          const stepFileName = `${crypto.randomUUID()}.${stepExtension}`;
          const stepImagePath = `${user.id}/${stepFileName}`;

          const { error: stepUploadError } = await supabase.storage
            .from("recipe-images")
            .upload(stepImagePath, step.image, {
              contentType: step.image.type,
              upsert: false,
            });

          if (stepUploadError) {
            throw stepUploadError;
          }

          uploadedPaths.push(stepImagePath);

          // 手順画像URLを取得
          const {
            data: { publicUrl: stepPublicUrl },
          } = supabase.storage
            .from("recipe-images")
            .getPublicUrl(stepImagePath);

          stepImageUrl = stepPublicUrl;
        }

        validSteps.push({
          instruction: step.instruction.trim(),
          image_url: stepImageUrl,
        });
      }

      // RPCでレシピ情報を一括登録
      const { data: recipeId, error: insertError } = await supabase.rpc(
        "create_recipe",
        {
          p_title: title.trim(),
          p_description: description.trim(),
          p_image_url: publicUrl,
          p_cooking_time: cookingTime ? Number(cookingTime) : null,
          p_servings: servings ? Number(servings) : null,
          p_ingredients: validIngredients,
          p_steps: validSteps,
          p_allergen_ids: selectedAllergenIds,
        }
      );

      if (insertError) {
        throw insertError;
      }

      // 投稿成功後、入力内容をリセット
      setImage(null);
      setPreviewUrl("");
      setTitle("");
      setDescription("");
      setCookingTime("");
      setServings("");

      setIngredients([{ name: "", amount: "" }]);
      setSteps([{ instruction: "", image: null, previewUrl: "" }]);

      setSelectedAllergenIds([]);
      setError("");

      // ファイル選択もリセット
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      // ローディング解除
      setLoading(false);

      // レシピ詳細画面へ移動
      router.push(`/recipe/${recipeId}`);
      router.refresh();
    } catch (err) {
      console.error("レシピ投稿エラー:", err);

      // 投稿に失敗した場合、アップロード済み画像をすべて削除
      if (uploadedPaths.length > 0) {
        const { error: deleteError } = await supabase.storage
          .from("recipe-images")
          .remove(uploadedPaths);

        if (deleteError) {
          console.error("画像削除エラー:", deleteError);
        }
      }

      setError("投稿に失敗しました。もう一度お試しください");
      setLoading(false);
    }
  };

  // 共通クラス
  const inputClass =
    "w-full min-w-0 box-border px-[14px] py-3 border border-[#ddd] rounded-[7px] text-[15px] bg-white text-[#222]";
  const textareaClass =
    "w-full box-border px-[14px] py-3 border border-[#ddd] rounded-[7px] text-[15px] resize-y font-[inherit] bg-white text-[#222]";
  const removeButtonClass =
    "border border-[#ddd] bg-white text-[#b44] py-[9px] px-[5px] rounded-[6px] cursor-pointer text-xs disabled:opacity-50 disabled:cursor-not-allowed";
  const addButtonClass =
    "self-start border border-[#222] bg-white text-[#222] py-[10px] px-4 rounded-[7px] cursor-pointer text-sm disabled:opacity-50 disabled:cursor-not-allowed";

  return (
    <main className="min-h-screen bg-[#f7f7f7] px-4 pt-[104px] pb-12 text-[#222]">
      <div className="mx-auto max-w-[760px] rounded-[14px] bg-white p-9 shadow-[0_2px_12px_rgba(0,0,0,0.05)]">
        <h1 className="mt-0 mb-2 text-[30px] font-bold">レシピ投稿</h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-[30px]">
          {/* レシピ画像 */}
          <section className="flex flex-col gap-3">
            <h2 className="m-0 text-[19px] font-bold">
              レシピ画像{" "}
              <span className="ml-2 rounded-[4px] bg-[#dc5555] px-[7px] py-[3px] align-middle text-[11px] text-white">
                必須
              </span>
            </h2>

            <div
              className="h-[260px] cursor-pointer overflow-hidden rounded-[10px] border-2 border-dashed border-[#ccc] bg-[#fafafa]"
              onClick={() => fileInputRef.current?.click()}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="レシピ画像プレビュー"
                  className="h-full w-full bg-[#eee] object-contain"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-[#888]">
                  <Image
                    src="/icon_image.png"
                    alt="画像追加"
                    width={40}
                    height={40}
                    className="opacity-40"
                  />
                  <span>画像を選択してください</span>
                  <small>JPEG / PNG・5MB以下</small>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png"
              onChange={handleImageChange}
              className="hidden"
            />
          </section>

          {/* タイトル */}
          <section className="flex flex-col gap-3">
            <h2 className="m-0 text-[19px] font-bold">
              レシピ名{" "}
              <span className="ml-2 rounded-[4px] bg-[#dc5555] px-[7px] py-[3px] align-middle text-[11px] text-white">
                必須
              </span>
            </h2>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={40}
              placeholder="例：簡単ふわふわオムライス"
              className={inputClass}
            />

            <small className="text-right text-xs text-[#999]">
              {title.length}/40文字
            </small>
          </section>

          {/* 説明 */}
          <section className="flex flex-col gap-3">
            <h2 className="m-0 text-[19px] font-bold">
              説明文{" "}
              <span className="ml-2 rounded-[4px] bg-[#dc5555] px-[7px] py-[3px] align-middle text-[11px] text-white">
                必須
              </span>
            </h2>

            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={150}
              rows={4}
              placeholder="レシピの特徴やおすすめポイントを入力してください。"
              className={textareaClass}
            />

            <small className="text-right text-xs text-[#999]">
              {description.length}/150文字
            </small>
          </section>

          {/* 調理時間・人数 */}
          <section className="flex flex-col gap-3">
            <h2 className="m-0 text-[19px] font-bold">調理時間・人数</h2>

            <div className="grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-2 text-sm">
                調理時間（分）
                <input
                  type="number"
                  min="1"
                  value={cookingTime}
                  onChange={(e) => setCookingTime(e.target.value)}
                  placeholder="例：30"
                  className={inputClass}
                />
              </label>

              <label className="flex flex-col gap-2 text-sm">
                何人分
                <input
                  type="number"
                  min="1"
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                  placeholder="例：2"
                  className={inputClass}
                />
              </label>
            </div>
          </section>

          {/* 材料 */}
          <section className="flex flex-col gap-3">
            <h2 className="m-0 text-[19px] font-bold">
              材料{" "}
              <span className="ml-2 rounded-[4px] bg-[#dc5555] px-[7px] py-[3px] align-middle text-[11px] text-white">
                必須
              </span>
            </h2>

            <div className="grid grid-cols-[1fr_1fr_52px] gap-2 text-[13px] text-[#777]">
              <span>材料名</span>
              <span>分量</span>
              <span />
            </div>

            {ingredients.map((item, index) => (
              <div
                key={index}
                className="grid grid-cols-[1fr_1fr_52px] items-center gap-2"
              >
                <input
                  value={item.name}
                  onChange={(e) =>
                    updateIngredient(index, "name", e.target.value)
                  }
                  maxLength={25}
                  placeholder="例：卵"
                  className={inputClass}
                />

                <input
                  value={item.amount}
                  onChange={(e) =>
                    updateIngredient(index, "amount", e.target.value)
                  }
                  maxLength={20}
                  placeholder="例：2個"
                  className={inputClass}
                />

                <button
                  type="button"
                  onClick={() => removeIngredient(index)}
                  disabled={ingredients.length === 1}
                  className={removeButtonClass}
                  aria-label="材料を削除"
                >
                  削除
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={addIngredient}
              disabled={ingredients.length >= 30}
              className={addButtonClass}
            >
              ＋ 材料を追加
            </button>
          </section>

          {/* 作り方 */}
          <section className="flex flex-col gap-3">
            <h2 className="m-0 text-[19px] font-bold">
              作り方{" "}
              <span className="ml-2 rounded-[4px] bg-[#dc5555] px-[7px] py-[3px] align-middle text-[11px] text-white">
                必須
              </span>
            </h2>

            {steps.map((step, index) => (
              <div
                key={index}
                className="flex flex-col gap-2 rounded-[8px] bg-[#fafafa] p-[14px]"
              >
                <div className="flex items-center justify-between">
                  <strong>STEP {index + 1}</strong>

                  <button
                    type="button"
                    onClick={() => removeStep(index)}
                    disabled={steps.length === 1}
                    className={removeButtonClass}
                  >
                    削除
                  </button>
                </div>

                {/* 手順の文章 */}
                <textarea
                  value={step.instruction}
                  onChange={(e) => updateStep(index, e.target.value)}
                  maxLength={150}
                  rows={3}
                  placeholder="作り方を入力してください。"
                  className={textareaClass}
                />

                <small className="text-right text-xs text-[#999]">
                  {step.instruction.length}/150文字
                </small>

                {/* 手順画像 */}
                <div className="mt-2 flex flex-col gap-[10px] border-t border-[#eee] pt-3">
                  <strong className="text-sm text-[#555]">
                    手順画像（任意）
                  </strong>

                  {step.previewUrl ? (
                    <div className="flex flex-col items-start gap-[10px]">
                      <img
                        src={step.previewUrl}
                        alt={`STEP ${index + 1} の画像プレビュー`}
                        className="max-h-[220px] max-w-full rounded-[8px] bg-[#eee] object-contain"
                      />

                      <div className="flex flex-wrap gap-2">
                        <label
                          htmlFor={`step-image-${index}`}
                          className="inline-flex cursor-pointer rounded-[6px] border border-[#222] bg-white px-3 py-2 text-[13px] text-[#222]"
                        >
                          画像を変更
                        </label>

                        <button
                          type="button"
                          onClick={() => removeStepImage(index)}
                          className="cursor-pointer rounded-[6px] border border-[#ddd] bg-white px-3 py-2 text-[13px] text-[#b44]"
                        >
                          画像を削除
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor={`step-image-${index}`}
                      className="inline-flex cursor-pointer self-start rounded-[7px] border border-[#222] bg-white px-4 py-[10px] text-sm text-[#222]"
                    >
                      ＋ 手順画像を追加
                    </label>
                  )}

                  <input
                    id={`step-image-${index}`}
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={(e) => handleStepImageChange(index, e)}
                    className="hidden"
                  />

                  <small className="text-xs text-[#999]">
                    JPEG / PNG・5MB以下
                  </small>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addStep}
              disabled={steps.length >= 20}
              className={addButtonClass}
            >
              ＋ 手順を追加
            </button>
          </section>

          {/* アレルゲン */}
          <section className="flex flex-col gap-3">
            <h2 className="m-0 text-[19px] font-bold">アレルゲン</h2>

            <p className="m-0 text-sm text-[#777]">
              このレシピで使用していないアレルゲンを選択してください。
            </p>

            {allergenLoading ? (
              <p>アレルゲンを読み込み中...</p>
            ) : allergens.length === 0 ? (
              <p>アレルゲン情報がありません。</p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
                {allergens.map((allergen) => (
                  <label
                    key={allergen.id}
                    className="flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selectedAllergenIds.includes(allergen.id)}
                      onChange={() => toggleAllergen(allergen.id)}
                    />
                    {allergen.name}
                  </label>
                ))}
              </div>
            )}
          </section>

          {/* エラー */}
          {error && (
            <div
              role="alert"
              className="rounded-[7px] border border-[#e7aaaa] bg-[#fff0f0] p-[14px] text-sm text-[#b22]"
            >
              {error}
            </div>
          )}

          {/* 投稿ボタン */}
          <button
            type="submit"
            disabled={loading || allergenLoading}
            className={`w-full cursor-pointer rounded-[8px] border-none bg-[#222] p-4 text-base font-bold text-white ${
              loading || allergenLoading ? "opacity-60" : "opacity-100"
            }`}
          >
            {loading ? "投稿中..." : "レシピを投稿する"}
          </button>
        </form>
      </div>
    </main>
  );
}