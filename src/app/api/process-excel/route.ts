import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'

interface ExcelProduct {
  itemsNo: string
  packing: string
  quantity: string
  price: string
  series?: string
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel'
    ]

    if (!validTypes.includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type. Please upload an Excel file.' }, { status: 400 })
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Process Excel file
    const workbook = XLSX.read(buffer, { type: 'buffer' })
    const sheetName = workbook.SheetNames[0]
    const worksheet = workbook.Sheets[sheetName]
    
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][]
    
    if (jsonData.length === 0) {
      return NextResponse.json({ error: 'No data found in the Excel file' }, { status: 400 })
    }

    const headers = jsonData[0] as string[]
    const dataRows = jsonData.slice(1)
    
    // Try to map columns automatically
    const products: ExcelProduct[] = []
    
    // Find column indices
    const itemsNoIndex = headers.findIndex(h => 
      h.toLowerCase().includes('item') || 
      h.toLowerCase().includes('no') || 
      h.toLowerCase().includes('product') ||
      h.toLowerCase().includes('code')
    )
    
    const packingIndex = headers.findIndex(h => 
      h.toLowerCase().includes('pack') || 
      h.toLowerCase().includes('qty') ||
      h.toLowerCase().includes('quantity')
    )
    
    const quantityIndex = headers.findIndex(h => 
      h.toLowerCase().includes('quantity') || 
      h.toLowerCase().includes('price') ||
      h.toLowerCase().includes('amount')
    )
    
    const priceIndex = headers.findIndex(h => 
      h.toLowerCase().includes('price') || 
      h.toLowerCase().includes('cost') ||
      h.toLowerCase().includes('rate')
    )
    
    const seriesIndex = headers.findIndex(h => 
      h.toLowerCase().includes('series') || 
      h.toLowerCase().includes('group')
    )

    // If automatic mapping fails, try to use the WAGO format
    if (itemsNoIndex === -1 || priceIndex === -1) {
      // Try WAGO format: Items No., Packing, Quantity, Price in ` Per 100pcs
      const wagoItemsNoIndex = headers.findIndex(h => 
        h.toString().toLowerCase().includes('items no')
      )
      const wagoPackingIndex = headers.findIndex(h => 
        h.toString().toLowerCase().includes('packing')
      )
      const wagoQuantityIndex = headers.findIndex(h => 
        h.toString().toLowerCase().includes('quantity')
      )
      const wagoPriceIndex = headers.findIndex(h => 
        h.toString().toLowerCase().includes('price')
      )
      
      if (wagoItemsNoIndex !== -1 && wagoPriceIndex !== -1) {
        // Process WAGO format
        dataRows.forEach((row, index) => {
          if (row[wagoItemsNoIndex] && row[wagoPriceIndex]) {
            const product: ExcelProduct = {
              itemsNo: row[wagoItemsNoIndex]?.toString() || '',
              packing: row[wagoPackingIndex]?.toString() || '',
              quantity: row[wagoQuantityIndex]?.toString() || '',
              price: row[wagoPriceIndex]?.toString() || '',
              series: extractSeriesFromItemNo(row[wagoItemsNoIndex]?.toString() || '')
            }
            products.push(product)
          }
        })
      } else {
        return NextResponse.json({ 
          error: 'Could not identify required columns. Please ensure your Excel has columns for Item Number and Price.' 
        }, { status: 400 })
      }
    } else {
      // Process standard format
      dataRows.forEach((row, index) => {
        if (row[itemsNoIndex] && row[priceIndex]) {
          const product: ExcelProduct = {
            itemsNo: row[itemsNoIndex]?.toString() || '',
            packing: packingIndex !== -1 ? row[packingIndex]?.toString() || '' : '',
            quantity: quantityIndex !== -1 ? row[quantityIndex]?.toString() || '' : '',
            price: row[priceIndex]?.toString() || '',
            series: seriesIndex !== -1 ? row[seriesIndex]?.toString() : extractSeriesFromItemNo(row[itemsNoIndex]?.toString() || '')
          }
          products.push(product)
        }
      })
    }

    if (products.length === 0) {
      return NextResponse.json({ error: 'No valid products found in the Excel file' }, { status: 400 })
    }

    const series = [...new Set(products.map(p => p.series).filter(Boolean))]

    return NextResponse.json({
      success: true,
      data: {
        products: products,
        totalProducts: products.length,
        series: series
      },
      message: `Successfully extracted ${products.length} products from Excel file`
    })

  } catch (error) {
    console.error('Excel processing error:', error)
    return NextResponse.json(
      { error: 'Failed to process Excel file' },
      { status: 500 }
    )
  }
}

function extractSeriesFromItemNo(itemNo: string): string {
  // Extract series from item number (e.g., "206-118" -> "206")
  const match = itemNo.match(/^(\d+)-/)
  return match ? match[1] : ''
}