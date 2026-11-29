import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext'
import { isValidEmail } from '../lib/authErrors'
import { authLabelCls, authInputCls, authSubmitCls, authPageCls, authCardCls, authDockCls } from '../lib/authStyles'
import { APP_NAME } from '../lib/app'
import { inviteApi } from '../services/api'
import { apiErrorMessage } from '../lib/apiError'
import { AssayMark } from '@/components/AssayMark'
import { ThemeSwitch } from '@/components/ThemeSwitch'
import AuthVisual from '../components/AuthVisual'
import { Checkbox } from '../components/ui/checkbox'
import { cn } from '@/lib/utils'

/*
  Davet iste (/register). Kayıt yalnız davetle: istek portfolio-service'e yazılır ve sahibine e-posta gider;
  onaylanınca Kratos'ta hesap açılır, davetli şifresini /recovery ile belirler.
*/

const EMPTY = { first: '', last: '', email: '', note: '', consent: false, website: '' }
const NOTE_MAX = 500

export default function InviteRequest() {
  const [form, setForm] = useState(EMPTY)
  const [fieldErr, setFieldErr] = useState({})
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const { t } = useLanguage()

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))

  const validate = () => {
    const e = {}
    if (!form.first.trim()) e.first = t('auth.errRequired')
    if (!form.last.trim()) e.last = t('auth.errRequired')
    if (!form.email.trim()) e.email = t('auth.errEmailRequired')
    else if (!isValidEmail(form.email.trim())) e.email = t('auth.errEmailInvalid')
    if (!form.consent) e.consent = t('auth.errConsent')
    setFieldErr(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!validate()) return
    setLoading(true)
    try {
      await inviteApi.request({
        firstName: form.first.trim(),
        lastName: form.last.trim(),
        email: form.email.trim(),
        note: form.note.trim() || null,
        consent: form.consent,
        website: form.website,
      })
      setDone(true)
    } catch (err) {
      // 429 sunucunun hata gövdesi olmadan döner (hız sınırı); diğerleri ortak yardımcıdan (BL-26)
      setError(err.response?.status === 429 ? t('invite.errTooMany') : apiErrorMessage(err, t))
    } finally {
      setLoading(false)
    }
  }

  const field = (key, type, label, placeholder, { autoComplete, inputMode } = {}) => (
    <div className="min-w-0">
      <label className={authLabelCls} htmlFor={`invite-${key}`}>{label}</label>
      <input
        id={`invite-${key}`}
        type={type}
        autoComplete={autoComplete}
        inputMode={inputMode}
        value={form[key]}
        onChange={(e) => set(key)(e.target.value)}
        placeholder={placeholder}
        className={authInputCls}
      />
      {fieldErr[key] && <p className="mt-1 text-micro text-down">{fieldErr[key]}</p>}
    </div>
  )

  return (
    <div className={authPageCls}>
      <div className={authCardCls}>
        <div className="flex items-center justify-between">
          <Link to="/landing" aria-label={`${APP_NAME} tanıtım sayfası`} className="inline-block rounded-sm hover:opacity-70">
            <AssayMark className="h-[30px] w-[30px]" />
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/landing" className="py-2.5 text-ui text-muted-foreground hover:text-foreground md:hidden">
              <span aria-hidden="true">&larr;</span> {APP_NAME} nedir?
            </Link>
            <ThemeSwitch iconOnly />
          </div>
        </div>

        {done ? (
          <div className="flex flex-1 flex-col" role="status">
            <h1 className="mt-6 text-head font-bold text-foreground md:mt-4">{t('invite.doneTitle')}</h1>
            <p className="mt-2 text-ui text-muted-foreground">{t('invite.doneBody')}</p>
            <Link to="/login" className={`${authSubmitCls} mt-6`}>{t('invite.backToLogin')}</Link>
          </div>
        ) : (
          <div className="flex flex-1 flex-col">
            <h1 className="mt-6 text-head font-bold text-foreground md:mt-4">{t('invite.title')}</h1>
            <p className="mt-1 text-ui text-muted-foreground">{t('invite.subtitle')}</p>

            {error && (
              <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-ui text-destructive" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-1 flex flex-1 flex-col" noValidate>
              <div className="grid grid-cols-2 gap-3">
                {field('first', 'text', t('auth.firstName'), '', { autoComplete: 'given-name' })}
                {field('last', 'text', t('auth.lastName'), '', { autoComplete: 'family-name' })}
              </div>
              {field('email', 'email', t('auth.email'), 'you@example.com', { autoComplete: 'email', inputMode: 'email' })}

              <label className={authLabelCls} htmlFor="invite-note">{t('invite.note')}</label>
              <textarea
                id="invite-note"
                rows={3}
                maxLength={NOTE_MAX}
                autoComplete="off"
                value={form.note}
                onChange={(e) => set('note')(e.target.value)}
                placeholder={t('invite.notePlaceholder')}
                className={cn(authInputCls, 'h-auto resize-none py-3 md:h-auto')}
              />

              {/* Görünmez tuzak alan: insan görmez ve doldurmaz; dolu gelirse sunucu isteği sessizce yok sayar */}
              <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
                <label htmlFor="invite-website">Website</label>
                <input id="invite-website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set('website')(e.target.value)} />
              </div>

              <Checkbox
                id="invite-consent"
                checked={form.consent}
                onCheckedChange={set('consent')}
                label={<span className="text-micro text-muted-foreground">{t('auth.consent')}</span>}
                className="mt-4 min-h-11 items-start py-1"
              />
              {fieldErr.consent && <p className="mt-1 text-micro text-down">{fieldErr.consent}</p>}

              <div className="flex-1 md:hidden" />
              <div className={authDockCls}>
                <button type="submit" disabled={loading} className={authSubmitCls}>
                  {loading ? t('invite.sending') : t('invite.submit')}
                </button>
                <p className="mt-3 text-center text-ui text-muted-foreground md:mt-5 md:text-left">
                  {t('auth.alreadyHaveAccount')}{' '}
                  <Link to="/login" reloadDocument className="font-semibold text-primary underline-offset-4 hover:underline">{t('auth.signIn')}</Link>
                </p>
              </div>
            </form>

            <p className="mt-4 hidden border-t border-border pt-4 md:block">
              <Link to="/landing" className="inline-flex items-center gap-1.5 text-ui text-muted-foreground hover:text-foreground">
                <span aria-hidden="true">&larr;</span> {APP_NAME} nedir?
              </Link>
            </p>
          </div>
        )}
      </div>
      <AuthVisual />
    </div>
  )
}
