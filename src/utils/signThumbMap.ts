// Auto-generated static thumbnail map extracted from sign videos.
import { ImageSourcePropType } from 'react-native';

export function getSignThumbAsset(id: string): ImageSourcePropType | null {
  if (!id) return null;
  const normalized = id.toLowerCase().replace(/\s+/g, '');
  switch (normalized) {
    case 'asl_a':
    case 'a':
      return require('../../assets/sign_thumbs/asl_a.jpg');
    case 'asl_b':
    case 'b':
      return require('../../assets/sign_thumbs/asl_b.jpg');
    case 'asl_d':
    case 'd':
      return require('../../assets/sign_thumbs/asl_d.jpg');
    case 'asl_e':
    case 'e':
      return require('../../assets/sign_thumbs/asl_e.jpg');
    case 'asl_f':
    case 'f':
      return require('../../assets/sign_thumbs/asl_f.jpg');
    case 'asl_g':
    case 'g':
      return require('../../assets/sign_thumbs/asl_g.jpg');
    case 'asl_h':
    case 'h':
      return require('../../assets/sign_thumbs/asl_h.jpg');
    case 'asl_i':
    case 'i':
      return require('../../assets/sign_thumbs/asl_i.jpg');
    case 'asl_j':
    case 'j':
      return require('../../assets/sign_thumbs/asl_j.jpg');
    case 'asl_k':
    case 'k':
      return require('../../assets/sign_thumbs/asl_k.jpg');
    case 'asl_m':
    case 'm':
      return require('../../assets/sign_thumbs/asl_m.jpg');
    case 'asl_n':
    case 'n':
      return require('../../assets/sign_thumbs/asl_n.jpg');
    case 'asl_o':
    case 'o':
      return require('../../assets/sign_thumbs/asl_o.jpg');
    case 'asl_p':
    case 'p':
      return require('../../assets/sign_thumbs/asl_p.jpg');
    case 'asl_q':
    case 'q':
      return require('../../assets/sign_thumbs/asl_q.jpg');
    case 'asl_r':
    case 'r':
      return require('../../assets/sign_thumbs/asl_r.jpg');
    case 'asl_s':
    case 's':
      return require('../../assets/sign_thumbs/asl_s.jpg');
    case 'asl_t':
    case 't':
      return require('../../assets/sign_thumbs/asl_t.jpg');
    case 'asl_u':
    case 'u':
      return require('../../assets/sign_thumbs/asl_u.jpg');
    case 'asl_v':
    case 'v':
      return require('../../assets/sign_thumbs/asl_v.jpg');
    case 'asl_w':
    case 'w':
      return require('../../assets/sign_thumbs/asl_w.jpg');
    case 'baby':
      return require('../../assets/sign_thumbs/baby.jpg');
    case 'blue':
      return require('../../assets/sign_thumbs/blue.jpg');
    case 'bye':
      return require('../../assets/sign_thumbs/bye.jpg');
    case 'drink':
      return require('../../assets/sign_thumbs/drink.jpg');
    case 'eat':
      return require('../../assets/sign_thumbs/eat.jpg');
    case 'father':
      return require('../../assets/sign_thumbs/father.jpg');
    case 'five':
      return require('../../assets/sign_thumbs/five.jpg');
    case 'food':
      return require('../../assets/sign_thumbs/food.jpg');
    case 'friend':
      return require('../../assets/sign_thumbs/friend.jpg');
    case 'give':
      return require('../../assets/sign_thumbs/give.jpg');
    case 'go':
      return require('../../assets/sign_thumbs/go.jpg');
    case 'goodbye':
      return require('../../assets/sign_thumbs/goodbye.jpg');
    case 'green':
      return require('../../assets/sign_thumbs/green.jpg');
    case 'hello':
      return require('../../assets/sign_thumbs/hello.jpg');
    case 'help':
      return require('../../assets/sign_thumbs/help.jpg');
    case 'home':
      return require('../../assets/sign_thumbs/home.jpg');
    case 'hot':
      return require('../../assets/sign_thumbs/hot.jpg');
    case 'hungry':
      return require('../../assets/sign_thumbs/hungry.jpg');
    case 'like':
      return require('../../assets/sign_thumbs/like.jpg');
    case 'morning':
      return require('../../assets/sign_thumbs/morning.jpg');
    case 'mother':
      return require('../../assets/sign_thumbs/mother.jpg');
    case 'need':
      return require('../../assets/sign_thumbs/need.jpg');
    case 'night':
      return require('../../assets/sign_thumbs/night.jpg');
    case 'no':
      return require('../../assets/sign_thumbs/no.jpg');
    case 'one':
      return require('../../assets/sign_thumbs/one.jpg');
    case 'please':
      return require('../../assets/sign_thumbs/please.jpg');
    case 'red':
      return require('../../assets/sign_thumbs/red.jpg');
    case 'school':
      return require('../../assets/sign_thumbs/school.jpg');
    case 'sleep':
      return require('../../assets/sign_thumbs/sleep.jpg');
    case 'sorry':
      return require('../../assets/sign_thumbs/sorry.jpg');
    case 'ten':
      return require('../../assets/sign_thumbs/ten.jpg');
    case 'thankyou':
      return require('../../assets/sign_thumbs/thankyou.jpg');
    case 'three':
      return require('../../assets/sign_thumbs/three.jpg');
    case 'tomorrow':
      return require('../../assets/sign_thumbs/tomorrow.jpg');
    case 'two':
      return require('../../assets/sign_thumbs/two.jpg');
    case 'understand':
      return require('../../assets/sign_thumbs/understand.jpg');
    case 'wait':
      return require('../../assets/sign_thumbs/wait.jpg');
    case 'want':
      return require('../../assets/sign_thumbs/want.jpg');
    case 'water':
      return require('../../assets/sign_thumbs/water.jpg');
    case 'work':
      return require('../../assets/sign_thumbs/work.jpg');
    case 'yes':
      return require('../../assets/sign_thumbs/yes.jpg');
    default:
      return null;
  }
}

export function getCloudinaryVideoThumbUrl(videoURL?: string | null): string | null {
  if (!videoURL) return null;
  const trimmed = videoURL.trim();
  if (!trimmed.includes('cloudinary.com') || !trimmed.includes('/video/upload/')) {
    return null;
  }
  const withTransform = trimmed.replace('/video/upload/', '/video/upload/so_1.0,w_420,h_262,c_fill,q_auto/');
  return withTransform.replace(/\.(mp4|mov|webm|mkv)(\?.*)?$/i, '.jpg');
}

export function resolveSignThumbnail(signId: string, videoURL?: string | null): ImageSourcePropType | null {
  const localThumb = getSignThumbAsset(signId);
  if (localThumb) return localThumb;
  const remoteUrl = getCloudinaryVideoThumbUrl(videoURL);
  return remoteUrl ? { uri: remoteUrl } : null;
}
