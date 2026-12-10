export interface SocialLink {
  name: string;
  url: string;
  display: string;
}

export const socials = {
  email: 'kimkh05.dev@gmail.com',
  phone: '010-3312-5024',
  github: {
    name: 'GitHub',
    url: 'https://github.com/rlarudgh',
    display: 'github.com/rlarudgh',
  } as SocialLink,
  linkedin: {
    name: 'LinkedIn',
    url: 'https://linkedin.com/in/kimkh05',
    display: 'linkedin.com/in/kimkh05',
  } as SocialLink,
  /** 블로그 목록에 RSS로 글을 함께 보여준다 (src/lib/velog.ts) */
  velogUsername: 'kimkh05',
  velog: {
    name: 'velog',
    url: 'https://velog.io/@kimkh05',
    display: 'velog.io/@kimkh05',
  } as SocialLink,
};
