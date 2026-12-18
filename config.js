const photoDirectory = './assets/photos/real/';
const coverPhoto = 'web/IMG_0211.jpg';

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
  location: { title: 'Địa điểm lễ thành hôn' },
  cover: photoDirectory + coverPhoto,
  portraitIndices: { groom: 0, bride: 2 },
  albumTablePhotos: { back: 12, middle: 3, front: 10 },
  albumScene: photoDirectory + 'xY45EXH-R7lA3BPNjDvCeUgr13ZQ6u88GA3v6N5b_VcI-TqerTnDEOWj4LLopYWVuN8yNDXxOSMgbvs2H5UDXRKCtfTL9tFSTWzNvevNLSlueJc95cN7uvlK1zOem1TU0oePn4leMl7y8zqer2HzJWoVzbAoOXBCMEVpw_VvqSf4LLEBxejzU3Ugr_prrxY2.jpg',
  gallery: [
    '1796271870217_2080043049022677307_6732053289227653259_7f0df72614eee714537127d3285c194c.jpg',
    '1796271881701_2080043049022677307_6732053289227653259_f9192a0774fde4658dd1d05473f9c556.jpg',
    '1796271891120_2080043049022677307_6732053289227653259_eece8ae3d422e7ff0632b1e5fc2a6614.jpg',
    '1796271975536_2080043049022677307_6732053289227653259_5d5e866cd31326f38e8c39c97095ae76.jpg',
    '1796272009456_2080043049022677307_6732053289227653259_e1e51303f9ee335a34717fcef2116088.jpg',
    '1796272022128_2080043049022677307_6732053289227653259_c5e31ec3b791298beb45f253caa7656a.jpg',
    'web/cho-hoa-01.jpg',
    'web/cho-hoa-02.jpg',
    '1796272088279_2080043049022677307_6732053289227653259_ee89766a0a905a589656a57f864e4000.jpg',
    '1796272102119_2080043049022677307_6732053289227653259_af35c61af63249a95ffc7ff1ed447ee4.jpg',
    '1796272128295_2080043049022677307_6732053289227653259_ff9600f9d38acda8565b846570964aa8.jpg',
    '1796272155159_2080043049022677307_6732053289227653259_6dcb93cebb37dfe83bcb04374678b331.jpg',
    '1796272177107_2080043049022677307_6732053289227653259_35a3e4a73b0f5558163e55bb2c7d9eef.jpg',
    coverPhoto
  ].map((file) => photoDirectory + file),
  audio: { src: './assets/music/wedding.mp3', enabled: false },
  gift: {
    enabled: true,
    recipient: 'Nguyễn Xuân Bộ',
    bank: 'MB Bank',
    account: '0393135118',
    qr: photoDirectory + '1796282526932_2080043049022677307_6732053289227653259_84a72bb9d03a8fbe4a0c209ee2abeff3.jpg',
    preview: { x: 160, y: 564, width: 850, height: 850 }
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
