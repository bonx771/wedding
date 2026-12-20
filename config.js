const photoDirectory = './assets/photos/real/';
const webPhotoDirectory = photoDirectory + 'web/';
const albumPhotos = Array.from({ length: 14 }, (_, index) => {
  return webPhotoDirectory + 'album-' + String(index + 1).padStart(2, '0') + '.webp';
});

export const wedding = {
  locale: 'vi-VN',
  timezone: 'Asia/Ho_Chi_Minh',
  groom: {
    shortName: 'Xuân Bộ',
    fullName: 'Nguyễn Xuân Bộ',
    parents: ['Nguyễn Xuân Bắc', 'Tiêu Thị Thêm'],
    address: 'Thôn Mạc Thủ 1, xã Hà Nam, thành phố Hải Phòng'
  },
  bride: {
    shortName: 'Thu Trang',
    fullName: 'Nguyễn Thị Thu Trang',
    parents: ['Nguyễn Đức Long', 'Nguyễn Thị Phượng'],
    address: 'Thôn Mạc Xá, xã Hà Nam, thành phố Hải Phòng'
  },
  events: {
    brideCeremony: {
      label: 'Lễ vu quy',
      at: '2027-01-11T12:30:00+07:00',
      lunar: '04 tháng 12 năm Bính Ngọ',
      venue: 'Tư gia nhà gái'
    },
    groomCeremony: {
      label: 'Lễ thành hôn',
      at: '2027-01-11T14:00:00+07:00',
      lunar: '04 tháng 12 năm Bính Ngọ',
      venue: 'Tư gia nhà trai'
    },
    reception: {
      label: 'Tiệc cưới',
      at: '2027-01-10',
      welcomeAt: null,
      lunar: '03 tháng 12 năm Bính Ngọ'
    }
  },
  location: {
    bride: { lat: 20.9104251, lng: 106.4675111 },
    groom: { lat: 20.9235844, lng: 106.447218 }
  },
  cover: albumPhotos.at(-1),
  portraits: {
    groom: webPhotoDirectory + 'portrait-groom.webp',
    bride: webPhotoDirectory + 'portrait-bride.webp'
  },
  albumTablePhotos: { back: 12, middle: 3, front: 10 },
  albumScene: photoDirectory + 'xY45EXH-R7lA3BPNjDvCeUgr13ZQ6u88GA3v6N5b_VcI-TqerTnDEOWj4LLopYWVuN8yNDXxOSMgbvs2H5UDXRKCtfTL9tFSTWzNvevNLSlueJc95cN7uvlK1zOem1TU0oePn4leMl7y8zqer2HzJWoVzbAoOXBCMEVpw_VvqSf4LLEBxejzU3Ugr_prrxY2.jpg',
  gallery: albumPhotos,
  audio: { src: './assets/music/wedding.mp3', enabled: false },
  gift: {
    enabled: true,
    recipients: [
      {
        side: 'bride',
        bank: 'Vietcombank',
        account: '1016121513',
        qr: photoDirectory + '1797777986607_7680085132963176307_7680085132963176307_b612ee69665de4a2391550cdc15de5ff.jpg',
        preview: { x: 144, y: 318, width: 332, height: 332 }
      },
      {
        side: 'groom',
        bank: 'MB Bank',
        account: '0393135118',
        qr: photoDirectory + '1796282526932_2080043049022677307_6732053289227653259_84a72bb9d03a8fbe4a0c209ee2abeff3.jpg',
        preview: { x: 187, y: 580, width: 796, height: 796 }
      }
    ]
  },
  storage: { mode: 'local', key: 'wedding-xuan-bo-thu-trang-v1' },
  guestbook: {
    supabaseUrl: 'https://yryrghvyiryesvyleosz.supabase.co',
    publishableKey: 'sb_publishable_TJnOIENrx-eEPrMfKVhguw_VQNC5HNW'
  },
  theme: {
    envelopeBackground: './assets/theme/envelope-background.webp',
    envelopeCover: './assets/theme/envelope-cover.webp',
    flower: './assets/theme/flower2-decoration.webp',
    paper: './assets/theme/paper.webp',
    paperNote: './assets/theme/papernote-background.webp',
    castle: './assets/theme/castle-background.webp',
    gift: './assets/theme/minimalism_darkred.webp',
    giftMini: [
      './assets/theme/gifts/riviera_blue.webp',
      './assets/theme/gifts/song_hy_v2_red.webp',
      './assets/theme/gifts/saraya_gold.webp',
      './assets/theme/gifts/folk_floral_blue.webp',
      './assets/theme/gifts/song_hy_red.webp',
      './assets/theme/gifts/baroque_v2_darkblue.webp',
      './assets/theme/gifts/double_dragon_green.webp'
    ]
  },
  suggestedWishes: [
    'Chúc hai bạn trăm năm hạnh phúc, luôn thương yêu và đồng hành cùng nhau trên mọi chặng đường.',
    'Chúc mừng hạnh phúc! Mong tổ ấm nhỏ luôn ngập tràn tiếng cười và những điều dịu dàng.',
    'Chúc hai bạn một hành trình mới thật nhiều yêu thương, bình an và những kỷ niệm đẹp.',
    'Mừng ngày vui của hai bạn. Chúc tình yêu luôn nồng nàn như ngày đầu và bền lâu theo năm tháng.',
    'Chúc cô dâu chú rể sống bên nhau thật lâu, cùng nhau xây nên một gia đình hạnh phúc.',
    'Ngày vui đã đến, chúc hai bạn luôn biết lắng nghe, sẻ chia và nâng niu nhau mỗi ngày.',
    'Thương chúc hai bạn về chung một nhà, cùng nhau đi qua mọi mùa vui và những ngày bình yên.',
    'Chúc mừng lễ thành hôn! Mong mỗi ngày sau này đều là một ngày đáng nhớ của tình yêu.'
  ]
};
