'use client'

import { useState, useCallback, useMemo } from 'react'
import { useDropzone } from 'react-dropzone'
import * as XLSX from 'xlsx'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Upload, Download, FileText, FileSpreadsheet, AlertCircle, CheckCircle, Loader2, HelpCircle, Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react'
import { saveAs } from 'file-saver'
import { toast } from 'sonner'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

interface WAGOProduct {
  id: string
  itemsNo: string
  packing: string
  quantity: string
  price: string
  series?: string
  listPrice: number
  unitPrice: number
  userQuantity: number
  totalPrice: number
  discountedTotalPrice?: number
  isSelected: boolean
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null)
  const [fileType, setFileType] = useState<'pdf' | 'excel' | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingProgress, setProcessingProgress] = useState(0)
  const [products, setProducts] = useState<WAGOProduct[]>([])
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set())
  const [discountPercentage, setDiscountPercentage] = useState<number>(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedSeries, setSelectedSeries] = useState<string>('all')
  const [availableSeries, setAvailableSeries] = useState<string[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)

  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const matchesSearch = searchTerm === '' || 
        product.itemsNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        product.series?.toLowerCase().includes(searchTerm.toLowerCase())
      
      const matchesSeries = selectedSeries === 'all' || product.series === selectedSeries
      
      return matchesSearch && matchesSeries
    })
  }, [products, searchTerm, selectedSeries])

  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return filteredProducts.slice(startIndex, endIndex)
  }, [filteredProducts, currentPage, itemsPerPage])

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'application/pdf'
    ]

    if (!validTypes.includes(file.type)) {
      setError('Please upload a PDF or Excel file containing the WAGO price list.')
      return
    }

    setError(null)
    setSuccess(null)
    setFile(file)
    setFileType(file.type === 'application/pdf' ? 'pdf' : 'excel')
    processFile(file)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
      'application/pdf': ['.pdf']
    },
    multiple: false
  })

  const processFile = async (file: File) => {
    setIsProcessing(true)
    setProcessingProgress(0)

    try {
      if (file.type === 'application/pdf') {
        await processWAGOPDF(file)
      } else {
        await processExcelFile(file)
      }
    } catch (err) {
      setError(`Error processing file: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setIsProcessing(false)
      setProcessingProgress(0)
    }
  }

  const processWAGOPDF = async (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    
    setProcessingProgress(30)
    
    const response = await fetch('/api/process-pdf', {
      method: 'POST',
      body: formData
    })
    
    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || 'Failed to process WAGO PDF')
    }
    
    setProcessingProgress(60)
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'PDF processing failed')
    }
    
    const { products: pdfProducts, series } = result.data
    
    const processedProducts: WAGOProduct[] = pdfProducts.map((product: any, index: number) => {
      const listPrice = parseFloat(product.price.replace(/[^0-9.-]+/g, '')) || 0
      const unitPrice = listPrice / 100
      
      return {
        id: `wago-${index}`,
        itemsNo: product.itemsNo,
        packing: product.packing,
        quantity: product.quantity,
        price: product.price,
        series: product.series,
        listPrice: listPrice,
        unitPrice: unitPrice,
        userQuantity: 1,
        totalPrice: unitPrice,
        isSelected: false
      }
    })
    
    setProducts(processedProducts)
    setAvailableSeries(series || [])
    setProcessingProgress(100)
    setCurrentPage(1)
    
    setSuccess(`Successfully processed WAGO PDF with ${processedProducts.length} products!`)
  }

  const processExcelFile = async (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    
    setProcessingProgress(30)
    
    const response = await fetch('/api/process-excel', {
      method: 'POST',
      body: formData
    })
    
    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || 'Failed to process Excel file')
    }
    
    setProcessingProgress(60)
    
    const result = await response.json()
    
    if (!result.success) {
      throw new Error(result.message || 'Excel processing failed')
    }
    
    const { products: excelProducts, series } = result.data
    
    const processedProducts: WAGOProduct[] = excelProducts.map((product: any, index: number) => {
      const listPrice = parseFloat(product.price.replace(/[^0-9.-]+/g, '')) || 0
      const unitPrice = listPrice / 100
      
      return {
        id: `excel-${index}`,
        itemsNo: product.itemsNo,
        packing: product.packing,
        quantity: product.quantity,
        price: product.price,
        series: product.series,
        listPrice: listPrice,
        unitPrice: unitPrice,
        userQuantity: 1,
        totalPrice: unitPrice,
        isSelected: false
      }
    })
    
    setProducts(processedProducts)
    setAvailableSeries(series || [])
    setProcessingProgress(100)
    setCurrentPage(1)
    
    setSuccess(`Successfully processed Excel file with ${processedProducts.length} products!`)
  }

  const handleProductSelection = (productId: string, checked: boolean) => {
    const newSelected = new Set(selectedProducts)
    if (checked) {
      newSelected.add(productId)
    } else {
      newSelected.delete(productId)
    }
    setSelectedProducts(newSelected)
    
    // Update product selection state
    setProducts(prev => prev.map(p => 
      p.id === productId ? { ...p, isSelected: checked } : p
    ))
  }

  const handleQuantityChange = (productId: string, quantity: number) => {
    if (quantity < 1) quantity = 1
    if (quantity > 9999) quantity = 9999
    
    setProducts(prev => prev.map(product => {
      if (product.id === productId) {
        const totalPrice = product.unitPrice * quantity
        return { 
          ...product, 
          userQuantity: quantity, 
          totalPrice: totalPrice,
          discountedTotalPrice: product.discountedTotalPrice ? 
            product.discountedTotalPrice / product.totalPrice * totalPrice : undefined
        }
      }
      return product
    }))
  }

  const handleSelectAll = (checked: boolean) => {
    const paginatedIds = new Set(paginatedProducts.map(p => p.id))
    const newSelected = checked 
      ? new Set([...selectedProducts, ...paginatedIds])
      : new Set([...selectedProducts].filter(id => !paginatedIds.has(id)))
    
    setSelectedProducts(newSelected)
    
    // Update paginated products selection state
    setProducts(prev => prev.map(p => 
      paginatedIds.has(p.id) ? { ...p, isSelected: checked } : p
    ))
  }

  const applyDiscount = () => {
    if (selectedProducts.size === 0) {
      setError('Please select at least one product to apply discount')
      return
    }
    
    if (discountPercentage <= 0 || discountPercentage > 100) {
      setError('Please enter a valid discount percentage (1-100)')
      return
    }
    
    // Update products with discounted prices
    setProducts(prev => prev.map(product => {
      if (selectedProducts.has(product.id)) {
        const discountedTotalPrice = product.totalPrice * (1 - discountPercentage / 100)
        return { ...product, discountedTotalPrice }
      }
      return product
    }))
    
    setSuccess(`Discount of ${discountPercentage}% applied to ${selectedProducts.size} selected products`)
  }

  const generateQuotation = () => {
    const selectedProductsData = products.filter(p => selectedProducts.has(p.id))
    
    if (selectedProductsData.length === 0) {
      setError('Please select at least one product for the quotation')
      return
    }

    try {
      // Create quotation data
      const quotationData = [
        ['WAGO Product Quotation'],
        ['Generated on:', new Date().toLocaleDateString()],
        ['Discount Applied:', `${discountPercentage}%`],
        ['Source File:', file?.name || 'Unknown'],
        [],
        ['Item No.', 'Series', 'Unit Price', 'Quantity', 'Total', 'Discounted Total', 'Savings'],
        ...selectedProductsData.map(product => {
          const unitPrice = product.unitPrice
          const quantity = product.userQuantity
          const total = product.totalPrice
          const discountedTotal = product.discountedTotalPrice || total
          const savings = total - discountedTotal
          
          return [
            product.itemsNo,
            product.series || '',
            `₹${unitPrice.toFixed(2)}`,
            quantity.toString(),
            `₹${total.toFixed(2)}`,
            `₹${discountedTotal.toFixed(2)}`,
            `₹${savings.toFixed(2)}`
          ]
        }),
        [],
        ['Summary'],
        ['Total Items:', selectedProductsData.length.toString()],
        ['Total Quantity:', selectedProductsData.reduce((sum, p) => sum + p.userQuantity, 0).toString()],
        ['Total Original Value:', `₹${selectedProductsData.reduce((sum, p) => sum + p.totalPrice, 0).toFixed(2)}`],
        ['Total Discounted Value:', `₹${selectedProductsData.reduce((sum, p) => sum + (p.discountedTotalPrice || p.totalPrice), 0).toFixed(2)}`],
        ['Total Savings:', `₹${selectedProductsData.reduce((sum, p) => sum + (p.totalPrice - (p.discountedTotalPrice || p.totalPrice)), 0).toFixed(2)}`]
      ]

      const ws = XLSX.utils.aoa_to_sheet(quotationData)
      
      // Style the worksheet
      ws['!cols'] = [
        { wch: 15 }, // Item No.
        { wch: 10 }, // Series
        { wch: 12 }, // Unit Price
        { wch: 10 }, // Quantity
        { wch: 12 }, // Total
        { wch: 15 }, // Discounted Total
        { wch: 12 }  // Savings
      ]

      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Quotation')

      // Generate Excel file and download
      const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      
      const fileName = `wago_quotation_${new Date().toISOString().split('T')[0]}.xlsx`
      saveAs(blob, fileName)
      
      setSuccess('Quotation Excel file downloaded successfully!')
    } catch (err) {
      setError(`Error generating quotation: ${err instanceof Error ? err.message : 'Unknown error'}`)
    }
  }

  const resetAll = () => {
    setFile(null)
    setFileType(null)
    setProducts([])
    setSelectedProducts(new Set())
    setDiscountPercentage(0)
    setError(null)
    setSuccess(null)
    setSearchTerm('')
    setSelectedSeries('all')
    setAvailableSeries([])
    setCurrentPage(1)
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  return (
    <TooltipProvider>
      <div className="container mx-auto p-6 max-w-7xl">
        <div className="mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <h1 className="text-3xl font-bold">WAGO Price List Quotation Generator</h1>
            <Tooltip>
              <TooltipTrigger>
                <HelpCircle className="h-5 w-5 text-muted-foreground" />
              </TooltipTrigger>
              <TooltipContent>
                <p className="max-w-xs">
                  Upload WAGO PDF/Excel price lists, set quantities, apply discounts, and generate quotations.
                </p>
              </TooltipContent>
            </Tooltip>
          </div>
          <p className="text-muted-foreground text-center">
            Upload WAGO price lists (PDF or Excel), set product quantities, apply discounts, and download quotation Excel files
          </p>
        </div>

        {/* Error and Success Messages */}
        {error && (
          <Alert className="mb-6" variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="mb-6">
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        )}

        {/* File Upload Section */}
        {!file && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Upload WAGO Price List
              </CardTitle>
              <CardDescription>
                Upload the WAGO price list as PDF or Excel file to extract product data
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                  isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'
                }`}
              >
                <input {...getInputProps()} />
                <div className="flex flex-col items-center gap-4">
                  <div className="flex gap-2">
                    <FileText className="h-12 w-12 text-blue-500" />
                    <FileSpreadsheet className="h-12 w-12 text-green-500" />
                  </div>
                  {isDragActive ? (
                    <p className="text-lg">Drop the file here...</p>
                  ) : (
                    <div>
                      <p className="text-lg mb-2">Drag & drop the WAGO price list here, or click to select</p>
                      <p className="text-sm text-muted-foreground">
                        Supports PDF and Excel files (.xlsx, .xls) with WAGO product data
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Processing Progress */}
        {isProcessing && (
          <Card className="mb-6">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 mb-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="font-medium">
                  Processing {fileType === 'pdf' ? 'WAGO PDF' : 'Excel file'}...
                </span>
              </div>
              <Progress value={processingProgress} className="w-full" />
              <p className="text-sm text-muted-foreground mt-2">
                {fileType === 'pdf' ? 'Extracting product data from WAGO PDF...' : 'Reading and parsing Excel file...'}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Product Search and Selection */}
        {products.length > 0 && (
          <div className="space-y-6">
            {/* Search and Filters */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-wrap items-center gap-4 mb-4">
                  <div className="flex items-center gap-2 flex-1 min-w-64">
                    <Search className="h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by item number or series..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="flex-1"
                    />
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4 text-muted-foreground" />
                    <Select value={selectedSeries} onValueChange={setSelectedSeries}>
                      <SelectTrigger className="w-40">
                        <SelectValue placeholder="Filter by series" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Series</SelectItem>
                        {availableSeries.map((series) => (
                          <SelectItem key={series} value={series}>
                            Series {series}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <Badge variant="secondary">
                    {filteredProducts.length} of {products.length} products
                  </Badge>
                </div>

                {/* Items per page */}
                <div className="flex items-center gap-2 mb-4">
                  <Label htmlFor="itemsPerPage">Items per page:</Label>
                  <Select value={itemsPerPage.toString()} onValueChange={(value) => {
                    setItemsPerPage(Number(value))
                    setCurrentPage(1)
                  }}>
                    <SelectTrigger className="w-20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Discount Controls */}
                <div className="flex flex-wrap items-center gap-4 pt-4 border-t">
                  <div className="flex items-center gap-2">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="flex items-center gap-2">
                          <Label htmlFor="discount">Discount (%):</Label>
                          <Input
                            id="discount"
                            type="number"
                            min="0"
                            max="100"
                            value={discountPercentage}
                            onChange={(e) => setDiscountPercentage(Number(e.target.value))}
                            className="w-20"
                          />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Enter discount percentage (1-100)</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button onClick={applyDiscount}>
                        Apply Discount to Selected
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Apply the discount to all selected products</p>
                    </TooltipContent>
                  </Tooltip>
                  <Badge variant="outline">
                    {selectedProducts.size} selected
                  </Badge>
                  <div className="flex gap-2 ml-auto">
                    <Button variant="outline" onClick={resetAll}>
                      Reset All
                    </Button>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button onClick={generateQuotation} className="flex items-center gap-2">
                          <Download className="h-4 w-4" />
                          Generate Quotation
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Download Excel quotation with selected products</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Product Table */}
            <Card>
              <CardContent className="p-0">
                <div className="max-h-96 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">
                          <Checkbox
                            checked={paginatedProducts.length > 0 && paginatedProducts.every(p => selectedProducts.has(p.id))}
                            onCheckedChange={handleSelectAll}
                          />
                        </TableHead>
                        <TableHead>Item No.</TableHead>
                        <TableHead>Series</TableHead>
                        <TableHead>Unit Price</TableHead>
                        <TableHead>Quantity</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Discounted Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedProducts.map((product) => (
                        <TableRow key={product.id}>
                          <TableCell>
                            <Checkbox
                              checked={selectedProducts.has(product.id)}
                              onCheckedChange={(checked) => handleProductSelection(product.id, checked as boolean)}
                            />
                          </TableCell>
                          <TableCell className="font-medium">{product.itemsNo}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{product.series || 'N/A'}</Badge>
                          </TableCell>
                          <TableCell>₹{product.unitPrice.toFixed(2)}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="1"
                              max="9999"
                              value={product.userQuantity}
                              onChange={(e) => handleQuantityChange(product.id, parseInt(e.target.value) || 1)}
                              className="w-20 h-8"
                            />
                          </TableCell>
                          <TableCell>₹{product.totalPrice.toFixed(2)}</TableCell>
                          <TableCell className="font-medium">
                            {selectedProducts.has(product.id) && product.discountedTotalPrice !== undefined ? (
                              <div className="flex items-center gap-2">
                                <span className="line-through text-muted-foreground">
                                  ₹{product.totalPrice.toFixed(2)}
                                </span>
                                <span className="text-green-600">
                                  ₹{product.discountedTotalPrice.toFixed(2)}
                                </span>
                              </div>
                            ) : (
                              <span>₹{product.totalPrice.toFixed(2)}</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                      Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredProducts.length)} of {filteredProducts.length} products
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Previous
                      </Button>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                          let pageNum
                          if (totalPages <= 5) {
                            pageNum = i + 1
                          } else if (currentPage <= 3) {
                            pageNum = i + 1
                          } else if (currentPage >= totalPages - 2) {
                            pageNum = totalPages - 4 + i
                          } else {
                            pageNum = currentPage - 2 + i
                          }
                          
                          return (
                            <Button
                              key={pageNum}
                              variant={currentPage === pageNum ? "default" : "outline"}
                              size="sm"
                              onClick={() => handlePageChange(pageNum)}
                            >
                              {pageNum}
                            </Button>
                          )
                        })}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages}
                      >
                        Next
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </TooltipProvider>
  )
}