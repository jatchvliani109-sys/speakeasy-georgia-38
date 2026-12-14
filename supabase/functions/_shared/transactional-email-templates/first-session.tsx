/// <reference types="npm:@types/react@18.3.1" />

// First-session email, for people who signed up but never finished a session.
//
// Sent once about a day after sign-up (and once more on day 5 of the trial if
// they still have not started), by the daily job. It never quotes a number,
// because for these people every number would be zero.

import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Html, Preview, Section, Text, Link } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  app_url?: string
}

const FirstSessionEmail = ({
  app_url = 'https://speakbusy.com/path/business',
}: Props) => (
  <Html lang="ka" dir="ltr">
    <Head>
      <meta charSet="utf-8" />
      <meta httpEquiv="Content-Type" content="text/html; charset=UTF-8" />
    </Head>
    <Preview>პირველ სესიას 5 წუთი სჭირდება</Preview>
    <Body style={body}>
      <Container style={outer}>
        <Container style={card}>
          <Section style={header}>
            <Text style={brand}>SpeakBusy</Text>
          </Section>

          <Section style={content}>
            <Text style={h1}>პირველი სესია 5 წუთია</Text>

            <Text style={p}>
              დარეგისტრირდი, მაგრამ პირველი სესია ჯერ არ დაგიწყია. ის სულ 5 წუთს
              გრძელდება: რამდენიმე ახალი ბიზნეს სიტყვა, მოკლე ვარჯიში და ნახავ,
              როგორ მუშაობს SpeakBusy.
            </Text>

            <Section style={{ margin: '18px 0 22px' }}>
              <Link href={app_url} style={button}>
                დაიწყე პირველი სესია
              </Link>
            </Section>
          </Section>

          <Section style={footer}>
            <Text style={footerText}>SpeakBusy · ბიზნეს ინგლისური ქართველებისთვის</Text>
          </Section>
        </Container>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: FirstSessionEmail,
  subject: 'SpeakBusy: პირველი სესია 5 წუთია',
  displayName: 'პირველი სესია (ჯერ არ დაუწყია)',
  previewData: {
    app_url: 'https://speakbusy.com/path/business',
  },
} satisfies TemplateEntry

const body = {
  margin: 0,
  padding: '24px 12px',
  backgroundColor: '#ffffff',
  fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif",
}
const outer = { backgroundColor: '#F0EEEB', padding: '16px 8px', borderRadius: '16px' }
const card = { maxWidth: '560px', backgroundColor: '#FFFFFF', borderRadius: '14px', overflow: 'hidden' as const, padding: 0 }
const header = { backgroundColor: '#5C1A2E', padding: '26px 32px' }
const brand = { margin: 0, color: '#FFFFFF', fontSize: '22px', fontWeight: 700, letterSpacing: '-0.2px' }
const content = { padding: '32px' }
const h1 = { margin: '0 0 14px', fontSize: '20px', lineHeight: 1.4, color: '#1C1C1E', fontWeight: 700 }
const p = { margin: '0 0 20px', fontSize: '15px', lineHeight: 1.75, color: '#3A3A3A' }
const infoBox = {
  backgroundColor: '#F8F5F0',
  border: '1px solid #E4E2DF',
  borderRadius: '10px',
  padding: '18px',
  marginBottom: '20px',
  textAlign: 'center' as const,
}
const statValue = { margin: 0, fontSize: '28px', lineHeight: 1.2, color: '#5C1A2E', fontWeight: 700 }
const statLabel = { margin: '2px 0 0', fontSize: '12px', color: '#8A8A8A' }
const button = {
  backgroundColor: '#C9A84C',
  borderRadius: '26px',
  display: 'inline-block',
  padding: '14px 30px',
  fontSize: '15px',
  fontWeight: 700,
  color: '#1C1C1E',
  textDecoration: 'none',
}
const linkStyle = { color: '#5C1A2E' }
const hr = { borderTop: '1px solid #E4E2DF', margin: '0 0 18px' }
const muted = { margin: 0, fontSize: '12px', lineHeight: 1.75, color: '#8A8A8A' }
const footer = { padding: '18px 32px', borderTop: '1px solid #E4E2DF' }
const footerText = { margin: 0, fontSize: '12px', color: '#8A8A8A' }
