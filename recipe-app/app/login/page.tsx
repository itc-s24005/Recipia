'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Image from 'next/image'

// スライダーに表示するレシピ画像（publicフォルダ内の画像パスや外部URLに変更してください）
const RECIPE_IMAGES = [
  { src: '/login_photo1.png', alt: '切っている' },
  { src: '/login_photo2.png', alt: '味噌汁' },
  { src: '/login_photo3.png', alt: 'クッキーを焼く' },
  { src: '/login_photo4.png', alt: 'みんなで料理' },
  { src: '/login_photo5.png', alt: '揚げ物' },
]

const RECIPE_IMAGES2 = [
  { src: '/login_photo6.png', alt: 'カレーライス' },
  { src: '/login_photo7.png', alt: 'エビチャーハン' },
  { src: '/login_photo8.png', alt: 'ケーキ' },
  { src: '/login_photo9.png', alt: '炊き込みご飯' },
  { src: '/login_photo10.png', alt: 'サラダ' },
]

export default function LoginPage() {
  useEffect(() => {
    document.title = "ログイン - Recipia";
  }, []);
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleGoogleLogin = async () => {
    setLoading(true)
    setError('')

    const supabase = createClient()

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/`,
      },
    })

    if (error) {
      setError('ログインに失敗しました。もう一度お試しください。')
      setLoading(false)
    }
  }

  return (
    <main style={{
      minHeight: '100vh',
      overflowX: 'hidden',
    }}>
      {/* インフィニット・マーキー用のCSS定義 */}
      <style>{`
        @keyframes marquee-scroll {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .marquee-track {
          display: flex;
          width: max-content;
          animation: marquee-scroll 30s linear infinite;
        }
        .marquee-track2 {
          display: flex;
          width: max-content;
          animation: marquee-scroll 30s linear infinite;
          animation-direction: reverse;
        }
      `}</style>

      <div style={{display: "flex", height: "720px"}}>
        <div style={{
          minWidth: "700px",
          padding: '30px 40px',
        }}>
          <Image
            src="/logo.png"
            alt="Recipiaのロゴ"
            width={150}
            height={50}
            priority
            style={{marginBottom: "120px"}}
          />
          <p style={{fontSize: "50px", marginBottom: "25px"}}>
            <span style={{fontWeight: "bold", color: "#669E53"}}>おいしい</span>と<span style={{fontWeight: "bold", color: "#669E53"}}>やさしい</span><br/>を共有しよう。
          </p>

          <p style={{ color: '#3f3f3f', marginBottom: '100px' }}>
            Recipiaは、アレルギーに配慮したレシピ投稿プラットフォームです。
          </p>

          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              padding: '5px',
              border: '1px solid #ddd',
              borderRadius: '25px',
              background: 'white',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontSize: '15px',
            }}
          >
            <Image
              src="/google-icon.png"
              alt="Google"
              width={35}
              height={35}
              style={{ marginRight: '8px', verticalAlign: 'middle' }}
            />
            {loading ? 'ログイン中...' : 'Googleでログイン'}
          </button>

          {error && (
            <p style={{ color: 'red', marginTop: '16px' }}>
              {error}
            </p>
          )}
        </div>

        {/* この下にインフィニット・マーキー／シームレススライダーを表示 */}
        <div style={{maxWidth: "full", overflow: "hidden", flex: 1, position: "relative"}}>
          <div
            className="marquee-wrapper"
            style={{
              width: '100%',
              overflow: 'hidden',
            }}
          >
            <div className="marquee-track">
              {/* 途切れずにループさせるため同じ配列を2回展開 */}
              {[...RECIPE_IMAGES, ...RECIPE_IMAGES].map((img, index) => (
                <img
                  key={index}
                  src={img.src}
                  alt={img.alt}
                  style={{
                    display: 'block',
                    width: '400px',
                    height: '360px',
                    objectFit: 'cover',
                    flexShrink: 0,
                  }}
                />
              ))}
            </div>
          </div>


          <div
            className="marquee-wrapper"
            style={{
              width: '100%',
              overflow: 'hidden',
            }}
          >
            <div className="marquee-track2">
              {/* 途切れずにループさせるため同じ配列を2回展開 */}
              {[...RECIPE_IMAGES2, ...RECIPE_IMAGES2].map((img, index) => (
                <img
                  key={index}
                  src={img.src}
                  alt={img.alt}
                  style={{
                    display: 'block',
                    width: '400px',
                    height: '360px',
                    objectFit: 'cover',
                    flexShrink: 0,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
