const photoDirectory = './assets/photos/real/';
const webPhotoDirectory = photoDirectory + 'web/optimized/';
const numberedPhoto = (number) => webPhotoDirectory + number + '.webp';
const albumPhotos = [7, 1, 19, 12, 8, 14, 2, 18, 16, 20, 9, 4, 5, 17, 13, 21].map(numberedPhoto);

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
      at: '2027-01-11T11:00:00+07:00',
      lunar: '04 tháng 12 năm Bính Ngọ',
      venue: 'Tư gia nhà gái'
    },
    groomCeremony: {
      label: 'Lễ thành hôn',
      at: '2027-01-11T12:00:00+07:00',
      lunar: '04 tháng 12 năm Bính Ngọ',
      venue: 'Tư gia nhà trai'
    },
    receptions: [
      {
        label: 'Tiệc cưới',
        at: '2027-01-10T16:00:00+07:00',
        lunar: '03 tháng 12 năm Bính Ngọ'
      },
      {
        label: 'Tiệc cưới',
        at: '2027-01-11T09:00:00+07:00',
        lunar: '04 tháng 12 năm Bính Ngọ'
      }
    ]
  },
  location: {
    bride: { lat: 20.9104251, lng: 106.4675111 },
    groom: { lat: 20.9235844, lng: 106.447218 }
  },
  cover: numberedPhoto(10),
  coverPhotos: {
    left: numberedPhoto(11),
    right: numberedPhoto(3)
  },
  heroPhoto: numberedPhoto(6),
  gallery: albumPhotos,
  albumOptions: {
    perspective: 1100,
    widthRatio: 44,
    minWidth: 124,
    maxWidth: 198,
    aspectRatio: 2 / 3,
    stagePadding: 40,
    // Distance, horizontal offset (card widths), depth (px), angle, scale, opacity.
    poses: [
      [0, 0, 0, 0, 1, 1],
      [1, .79, -130, 43, .94, .88],
      [2, 1.29, -258, 57, .86, .59],
      [3, 1.79, -398, 67, .76, .22],
      [3.45, 2.07, -475, 72, .7, 0]
    ],
    preloadMargin: 400,
    preloadRange: 3,
    visibleThreshold: .45,
    buttonDuration: 525,
    autoplayDuration: 550,
    snapDuration: [225, 425],
    easing: [.4, 0, .2, 1],
    autoplay: false,
    autoplayDelay: 1750,
    hoverDelay: 425,
    interactionDelay: 4800,
    dragSensitivity: 1,
    directionThreshold: 8,
    swipeThreshold: .2,
    velocityThreshold: .35,
    velocityWindow: 100,
    loop: true,
    maxQueued: 3
  },
  audio: { src: './assets/music/wedding.mp3', enabled: true },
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
