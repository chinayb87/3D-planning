import multer from 'multer'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const isExcel = file.mimetype.includes('excel') ||
                   file.mimetype.includes('spreadsheet') ||
                   file.originalname.endsWith('.xlsx') ||
                   file.originalname.endsWith('.xls')
    if (isExcel) {
      cb(null, true)
    } else {
      cb(new Error('只允许上传Excel文件'))
    }
  }
})

export const uploadSingle = upload.single('file')
